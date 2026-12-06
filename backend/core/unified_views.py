from __future__ import annotations

from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import CustomerProfile, ProviderProfile, User
from bookings.models import Booking
from core.finance import get_provider_balances
from core.models import (
    Division,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    VerificationSubmission,
    WithdrawalRequest,
)
from learn.booking_models import ACTIVE_SLOT_HOLDING_STATUSES, BookingStatus, LessonBooking
from learn.models import TeacherProfile
from learn.package_models import PackagePurchase
from payouts.models import ProviderPayoutProfile
from requests_div.models import ProfessionalProfile, QuotationRequest, RequestOrder


def _is_staff_or_admin(user: User) -> bool:
    return bool(user.is_staff or user.role == User.Role.ADMIN)


def _two_factor_summary(user: User) -> dict:
    cfg = getattr(user, "two_factor_config", None)
    return {
        "is_enabled": bool(cfg and cfg.is_enabled),
        "is_mandatory": bool(
            _is_staff_or_admin(user)
            or ProviderMembership.objects.filter(
                user=user,
                division=Division.LEARN,
                status=ProviderMembership.Status.APPROVED,
            ).exists()
        ),
    }


def _has_payout_configured(user: User) -> bool:
    if ProviderPayoutProfile.objects.filter(user=user).exists():
        return True
    umrah_profile = getattr(user, "provider_profile", None)
    return bool(umrah_profile and ProviderPayoutProfile.objects.filter(provider=umrah_profile).exists())


class UnifiedBecomeProviderView(APIView):
    """Allow any standard user account to apply independently to one or more divisions."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        if _is_staff_or_admin(request.user):
            return Response({"detail": "Staff accounts cannot apply as public providers."}, status=status.HTTP_403_FORBIDDEN)
        memberships = {
            m.division: {
                "id": m.id,
                "division": m.division,
                "status": m.status,
                "notes": m.rejection_reason,
                "updated_at": m.updated_at,
            }
            for m in ProviderMembership.objects.filter(user=request.user)
        }
        docs = [
            {
                "id": str(d.id),
                "category": d.category,
                "original_filename": d.original_filename,
                "created_at": d.created_at,
            }
            for d in PrivateDocument.objects.filter(owner=request.user).order_by("-created_at")[:20]
        ]
        return Response(
            {
                "divisions": {
                    div: memberships.get(div, {"division": div, "status": "NOT_APPLIED"})
                    for div in (Division.UMRAH, Division.LEARN, Division.REQUESTS)
                },
                "reusable_documents": docs,
            }
        )

    def post(self, request):
        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts cannot apply as public providers."}, status=status.HTTP_403_FORBIDDEN)

        raw_divisions = request.data.get("divisions") or []
        if isinstance(raw_divisions, str):
            raw_divisions = [raw_divisions]
        divisions = [str(d).strip().upper() for d in raw_divisions if str(d).strip()]
        valid = {Division.UMRAH, Division.LEARN, Division.REQUESTS}
        if not divisions or any(d not in valid for d in divisions):
            return Response(
                {"detail": "Select at least one valid division: UMRAH, LEARN, or REQUESTS."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        display_name = str(
            request.data.get("display_name") or f"{user.first_name} {user.last_name}".strip() or user.username
        ).strip()
        bio = str(request.data.get("bio") or "").strip()
        city = str(request.data.get("city") or "Makkah").strip() or "Makkah"
        country = str(request.data.get("country") or "").strip()
        provider_type = str(request.data.get("provider_type") or "INDIVIDUAL").strip().upper()
        if provider_type not in ("INDIVIDUAL", "BUSINESS"):
            provider_type = "INDIVIDUAL"
        notes = str(request.data.get("notes") or "").strip()
        doc_id = request.data.get("document_id")
        doc = None
        if doc_id:
            doc = PrivateDocument.objects.filter(pk=doc_id, owner=user).first()
            if not doc:
                return Response({"detail": "Reusable document not found for your account."}, status=status.HTTP_400_BAD_REQUEST)

        created_or_updated = []
        with transaction.atomic():
            for div in divisions:
                membership, created = ProviderMembership.objects.get_or_create(
                    user=user,
                    division=div,
                    defaults={"status": ProviderMembership.Status.PENDING},
                )
                if not created and membership.status in {
                    ProviderMembership.Status.DRAFT,
                    ProviderMembership.Status.REJECTED,
                    ProviderMembership.Status.INFO_REQUIRED,
                }:
                    membership.status = ProviderMembership.Status.PENDING
                    membership.save(update_fields=["status", "updated_at"])

                if doc or notes:
                    VerificationSubmission.objects.create(
                        membership=membership,
                        document=doc,
                        notes=notes,
                        status=ProviderMembership.Status.PENDING,
                    )

                if div == Division.UMRAH:
                    ProviderProfile.objects.get_or_create(
                        user=user,
                        defaults={
                            "professional_name": display_name,
                            "bio": bio,
                            "city": city,
                            "base_locations": [city],
                            "verification_status": ProviderProfile.VerificationStatus.PENDING,
                        },
                    )
                elif div == Division.LEARN:
                    TeacherProfile.objects.get_or_create(
                        membership=membership,
                        defaults={
                            "display_name": display_name,
                            "bio": bio,
                            "timezone": "UTC",
                            "application_status": "PENDING",
                        },
                    )
                elif div == Division.REQUESTS:
                    ProfessionalProfile.objects.get_or_create(
                        membership=membership,
                        defaults={
                            "provider_type": provider_type,
                            "display_name": display_name,
                            "headline": bio[:140] if bio else "",
                            "bio": bio,
                            "country": country,
                            "application_status": ProfessionalProfile.ApplicationStatus.SUBMITTED,
                        },
                    )

                created_or_updated.append({"division": membership.division, "status": membership.status})

        return Response({"applied": created_or_updated}, status=status.HTTP_201_CREATED)


class UnifiedCustomerOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts do not have customer purchasing dashboards."}, status=status.HTTP_403_FORBIDDEN)

        umrah_qs = Booking.objects.filter(customer=user).select_related("service").order_by("-created_at")
        umrah_bookings = [
            {
                "id": b.id,
                "reference": b.reference,
                "service_title": b.service.title,
                "status": b.status,
                "total_amount": str(b.total_amount),
                "currency": b.currency,
                "created_at": b.created_at,
            }
            for b in umrah_qs[:10]
        ]
        upcoming_umrah_count = umrah_qs.filter(
            status__in=[Booking.Status.REQUESTED, Booking.Status.ACCEPTED, Booking.Status.IN_PROGRESS]
        ).count()

        learn_qs = LessonBooking.objects.filter(student=user).order_by("-created_at")
        learn_bookings = [
            {
                "id": lb.id,
                "offer_title": lb.offer_title_snapshot,
                "booking_status": lb.booking_status,
                "start_utc": lb.start_utc,
                "gross_amount_usd": str(lb.gross_amount_usd),
            }
            for lb in learn_qs[:10]
        ]
        active_lessons_count = learn_qs.filter(
            booking_status__in=ACTIVE_SLOT_HOLDING_STATUSES
        ).count()

        learn_packages = [
            {
                "id": p.id,
                "package_title": p.offer_title_snapshot,
                "total_lessons": p.total_lessons,
                "status": p.status,
                "payment_status": p.payment_status,
            }
            for p in PackagePurchase.objects.filter(student=user).order_by("-created_at")[:10]
        ]

        requests_qs = RequestOrder.objects.filter(customer=user).order_by("-created_at")
        request_orders = [
            {
                "id": ro.id,
                "title": ro.title_snapshot,
                "order_status": ro.order_status,
                "payment_status": ro.payment_status,
                "gross_amount_usd": str(ro.gross_amount_usd),
                "created_at": ro.created_at,
            }
            for ro in requests_qs[:10]
        ]
        active_projects_count = requests_qs.filter(
            order_status__in=[
                RequestOrder.OrderStatus.REQUESTED,
                RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT,
                RequestOrder.OrderStatus.IN_PROGRESS,
                RequestOrder.OrderStatus.DELIVERED,
                RequestOrder.OrderStatus.REVISION_REQUESTED,
            ]
        ).count()

        quotation_requests = [
            {
                "id": qr.id,
                "title": qr.title,
                "status": qr.status,
                "created_at": qr.created_at,
            }
            for qr in QuotationRequest.objects.filter(customer=user).order_by("-created_at")[:10]
        ]

        return Response(
            {
                "counts": {
                    "upcoming_bookings": upcoming_umrah_count,
                    "active_lessons": active_lessons_count,
                    "active_projects": active_projects_count,
                },
                "umrah_bookings": umrah_bookings,
                "learn_bookings": learn_bookings,
                "learn_packages": learn_packages,
                "request_orders": request_orders,
                "quotation_requests": quotation_requests,
                "two_factor": _two_factor_summary(user),
            }
        )


class UnifiedProviderOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts cannot access provider dashboards."}, status=status.HTTP_403_FORBIDDEN)

        membership_rows = {
            m.division: m
            for m in ProviderMembership.objects.filter(user=user)
        }
        memberships_simple = {}
        division_details = {}
        approved_count = 0

        umrah_profile = getattr(user, "provider_profile", None)

        for div in (Division.UMRAH, Division.LEARN, Division.REQUESTS):
            m = membership_rows.get(div)
            m_status = m.status if m else "NOT_APPLIED"
            if m_status == ProviderMembership.Status.APPROVED:
                approved_count += 1
            memberships_simple[div] = m_status

            profile_completed = False
            is_discoverable = False
            if div == Division.UMRAH and umrah_profile is not None:
                profile_completed = bool(umrah_profile.professional_name and umrah_profile.bio)
                is_discoverable = bool(umrah_profile.is_accepting_bookings and m_status == ProviderMembership.Status.APPROVED)
            elif div == Division.LEARN and m is not None:
                tp = getattr(m, "teacher_profile", None)
                if tp is not None:
                    profile_completed = bool(tp.display_name and tp.bio)
                    is_discoverable = bool(tp.is_discoverable)
            elif div == Division.REQUESTS and m is not None:
                pp = getattr(m, "professional_profile", None)
                if pp is not None:
                    profile_completed = bool(pp.display_name and pp.bio)
                    is_discoverable = bool(pp.is_discoverable)

            division_details[div] = {
                "division": div,
                "status": m_status,
                "notes": m.rejection_reason if m else "",
                "updated_at": m.updated_at if m else None,
                "profile_completed": profile_completed,
                "is_discoverable": is_discoverable,
            }

        umrah_bookings_qs = Booking.objects.filter(provider__user=user).select_related("service").order_by("-created_at")
        learn_lessons_qs = LessonBooking.objects.filter(teacher__membership__user=user).order_by("-created_at")
        request_orders_qs = RequestOrder.objects.filter(provider__membership__user=user).order_by("-created_at")

        active_umrah = umrah_bookings_qs.filter(
            status__in=[Booking.Status.REQUESTED, Booking.Status.ACCEPTED, Booking.Status.IN_PROGRESS]
        ).count()
        active_learn = learn_lessons_qs.filter(
            booking_status__in=ACTIVE_SLOT_HOLDING_STATUSES
        ).count()
        active_requests = request_orders_qs.filter(
            order_status__in=[
                RequestOrder.OrderStatus.REQUESTED,
                RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT,
                RequestOrder.OrderStatus.IN_PROGRESS,
                RequestOrder.OrderStatus.DELIVERED,
                RequestOrder.OrderStatus.REVISION_REQUESTED,
            ]
        ).count()

        recent_activity = []
        for b in umrah_bookings_qs[:5]:
            recent_activity.append(
                {
                    "division": Division.UMRAH,
                    "id": b.id,
                    "title": b.service.title,
                    "status": b.status,
                    "amount": str(b.total_amount),
                    "currency": b.currency,
                    "timestamp": b.created_at,
                }
            )
        for lb in learn_lessons_qs[:5]:
            recent_activity.append(
                {
                    "division": Division.LEARN,
                    "id": lb.id,
                    "title": lb.offer_title_snapshot,
                    "status": lb.booking_status,
                    "amount": str(lb.gross_amount_usd),
                    "currency": "USD",
                    "timestamp": lb.created_at,
                }
            )
        for ro in request_orders_qs[:5]:
            recent_activity.append(
                {
                    "division": Division.REQUESTS,
                    "id": ro.id,
                    "title": ro.title_snapshot,
                    "status": ro.order_status,
                    "amount": str(ro.gross_amount_usd),
                    "currency": "USD",
                    "timestamp": ro.created_at,
                }
            )
        recent_activity.sort(key=lambda item: item["timestamp"] or timezone.now(), reverse=True)

        actions_requiring_attention = []
        for div, detail in division_details.items():
            if detail["status"] == ProviderMembership.Status.INFO_REQUIRED:
                actions_requiring_attention.append(
                    {
                        "division": div,
                        "type": "INFO_REQUIRED",
                        "message": detail["notes"] or "Additional information requested for your application",
                    }
                )
            elif detail["status"] == ProviderMembership.Status.DRAFT:
                actions_requiring_attention.append(
                    {
                        "division": div,
                        "type": "DRAFT",
                        "message": "Complete and submit your draft application",
                    }
                )
        two_fa = _two_factor_summary(user)
        if memberships_simple.get(Division.LEARN) == ProviderMembership.Status.APPROVED and not two_fa["is_enabled"]:
            actions_requiring_attention.append(
                {
                    "division": Division.LEARN,
                    "type": "TWO_FACTOR_REQUIRED",
                    "message": "Enable two-factor authentication to publish Link Learn lessons",
                }
            )

        upcoming_bookings = (
            umrah_bookings_qs.filter(status__in=[Booking.Status.ACCEPTED, Booking.Status.IN_PROGRESS]).count()
            + learn_lessons_qs.filter(booking_status=BookingStatus.CONFIRMED).count()
            + request_orders_qs.filter(
                order_status__in=[
                    RequestOrder.OrderStatus.IN_PROGRESS,
                    RequestOrder.OrderStatus.DELIVERED,
                    RequestOrder.OrderStatus.REVISION_REQUESTED,
                ]
            ).count()
        )
        completed_services = (
            umrah_bookings_qs.filter(status=Booking.Status.COMPLETED).count()
            + learn_lessons_qs.filter(booking_status=BookingStatus.COMPLETED).count()
            + request_orders_qs.filter(order_status=RequestOrder.OrderStatus.COMPLETED).count()
        )
        has_historical_finances = bool(
            LedgerEntry.objects.filter(provider=user).exists()
            or WithdrawalRequest.objects.filter(provider=user).exists()
            or umrah_bookings_qs.exclude(pricing_policy_version="v3_free_direct").exists()
            or learn_lessons_qs.exclude(pricing_policy_version="v3_free_direct").exists()
            or request_orders_qs.exclude(pricing_policy_version="v3_free_direct").exists()
        )

        return Response(
            {
                "memberships": memberships_simple,
                "division_details": division_details,
                "balances": {
                    "ALL": get_provider_balances(user),
                    "UMRAH": get_provider_balances(user, Division.UMRAH),
                    "LEARN": get_provider_balances(user, Division.LEARN),
                    "REQUESTS": get_provider_balances(user, Division.REQUESTS),
                },
                "counts": {
                    "umrah_bookings": umrah_bookings_qs.count(),
                    "learn_lessons": learn_lessons_qs.count(),
                    "request_orders": request_orders_qs.count(),
                    "active_orders": active_umrah + active_learn + active_requests,
                    "upcoming_bookings": upcoming_bookings,
                    "completed_services": completed_services,
                    "approved_divisions": approved_count,
                },
                "has_historical_finances": has_historical_finances,
                "recent_activity": recent_activity[:12],
                "actions_requiring_attention": actions_requiring_attention,
                "two_factor": two_fa,
                "payout_configured": _has_payout_configured(user),
            }
        )


class UnifiedFinancesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts do not hold provider financial ledgers."}, status=status.HTTP_403_FORBIDDEN)

        division = (request.query_params.get("division") or "ALL").strip().upper()
        valid_divisions = {"ALL", Division.UMRAH, Division.LEARN, Division.REQUESTS}
        if division not in valid_divisions:
            division = "ALL"

        div_arg = None if division == "ALL" else division
        selected_bal = get_provider_balances(user, div_arg)

        by_division = {
            div: get_provider_balances(user, div)
            for div in (Division.UMRAH, Division.LEARN, Division.REQUESTS)
        }

        def _lifetime(b: dict) -> str:
            total = (
                Decimal(b.get("pending", "0.00"))
                + Decimal(b.get("available", "0.00"))
                + Decimal(b.get("reserved", "0.00"))
                + Decimal(b.get("paid", "0.00"))
            )
            return f"{total:.2f}"

        ledger_qs = LedgerEntry.objects.filter(provider=user)
        wd_qs = WithdrawalRequest.objects.filter(provider=user)
        if div_arg:
            ledger_qs = ledger_qs.filter(division=div_arg)
            wd_qs = wd_qs.filter(division=div_arg)

        transactions = [
            {
                "id": str(e.id),
                "division": e.division,
                "entry_type": e.entry_type,
                "bucket": e.bucket,
                "amount": str(e.amount),
                "currency": e.currency,
                "reference_id": e.reference_id,
                "notes": e.notes,
                "created_at": e.created_at,
            }
            for e in ledger_qs.order_by("-created_at")[:30]
        ]

        withdrawals = [
            {
                "id": str(w.id),
                "division": w.division,
                "amount": str(w.amount),
                "currency": w.currency,
                "status": w.status,
                "payout_method": w.payout_method,
                "created_at": w.created_at,
                "processed_at": w.processed_at,
            }
            for w in wd_qs.order_by("-created_at")[:20]
        ]

        has_historical_finances = bool(
            LedgerEntry.objects.filter(provider=user).exists()
            or WithdrawalRequest.objects.filter(provider=user).exists()
            or Booking.objects.filter(provider__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
            or LessonBooking.objects.filter(teacher__membership__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
            or RequestOrder.objects.filter(provider__membership__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
        )

        return Response(
            {
                "division": division,
                "has_historical_finances": has_historical_finances,
                "summary": {
                    "available": selected_bal["available"],
                    "pending": selected_bal["pending"],
                    "reserved": selected_bal["reserved"],
                    "frozen": selected_bal["frozen"],
                    "total_withdrawn": selected_bal["paid"],
                    "platform_fees": selected_bal["platform_commission"],
                    "lifetime_earnings": _lifetime(selected_bal),
                },
                "earnings_by_division": {
                    div: {
                        **bal,
                        "lifetime_earnings": _lifetime(bal),
                    }
                    for div, bal in by_division.items()
                },
                "transactions": transactions,
                "withdrawals": withdrawals,
                "payout_configured": _has_payout_configured(user),
            }
        )


class UnifiedAccountSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        cp, _ = CustomerProfile.objects.get_or_create(user=user)
        memberships = {
            m.division: m.status
            for m in ProviderMembership.objects.filter(user=user)
        }
        has_historical_finances = bool(
            LedgerEntry.objects.filter(provider=user).exists()
            or WithdrawalRequest.objects.filter(provider=user).exists()
            or Booking.objects.filter(provider__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
            or LessonBooking.objects.filter(teacher__membership__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
            or RequestOrder.objects.filter(provider__membership__user=user).exclude(pricing_policy_version="v3_free_direct").exists()
        )
        return Response(
            {
                "has_historical_finances": has_historical_finances,
                "personal": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "phone_number": user.phone_number,
                    "preferred_language": (cp.preferred_languages[0] if cp.preferred_languages else "en"),
                    "active_workspace_mode": user.active_workspace_mode,
                },
                "customer_profile": {
                    "country": cp.country,
                    "city": cp.city,
                    "preferred_languages": cp.preferred_languages,
                },
                "memberships": {
                    div: memberships.get(div, "NOT_APPLIED")
                    for div in (Division.UMRAH, Division.LEARN, Division.REQUESTS)
                },
                "two_factor": _two_factor_summary(user),
                "payout_configured": _has_payout_configured(user),
            }
        )

    def patch(self, request):
        user = request.user
        cp, _ = CustomerProfile.objects.get_or_create(user=user)

        personal_data = request.data.get("personal") if isinstance(request.data.get("personal"), dict) else request.data
        user_fields = []
        for field in ("first_name", "last_name", "phone_number"):
            if field in personal_data:
                val = str(personal_data.get(field) or "").strip()
                setattr(user, field, val)
                user_fields.append(field)
        if user_fields:
            user_fields.append("updated_at")
            user.save(update_fields=user_fields)

        cp_data = request.data.get("customer_profile") if isinstance(request.data.get("customer_profile"), dict) else request.data
        cp_fields = []
        if "preferred_language" in personal_data:
            lang = str(personal_data.get("preferred_language") or "").strip()
            if lang in ("en", "ar"):
                existing_langs = [x for x in (cp.preferred_languages or []) if x not in ("en", "ar")]
                cp.preferred_languages = [lang] + existing_langs
                cp_fields.append("preferred_languages")
        for field in ("country", "city"):
            if field in cp_data:
                setattr(cp, field, str(cp_data.get(field) or "").strip())
                cp_fields.append(field)
        if "preferred_languages" in cp_data and isinstance(cp_data["preferred_languages"], list):
            cp.preferred_languages = [str(x).strip() for x in cp_data["preferred_languages"] if str(x).strip()]
            cp_fields.append("preferred_languages")
        if cp_fields:
            cp_fields.append("updated_at")
            cp.save(update_fields=cp_fields)

        return self.get(request)


class UmrahOnboardingView(APIView):
    """Dedicated 5-step Umrah Services application with service-specific eligibility."""

    permission_classes = [IsAuthenticated]
    VALID_SERVICES = {"UMRAH_BADAL", "ZIYARAH_GUIDE", "UMRAH_ASSISTANT"}

    def get(self, request):
        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts cannot apply as Umrah providers."}, status=status.HTTP_403_FORBIDDEN)
        membership = ProviderMembership.objects.filter(user=user, division=Division.UMRAH).first()
        profile = getattr(user, "provider_profile", None)
        docs = [
            {
                "id": str(d.id),
                "category": d.category,
                "original_filename": d.original_filename,
                "created_at": d.created_at,
            }
            for d in PrivateDocument.objects.filter(owner=user).order_by("-created_at")[:20]
        ]
        return Response(
            {
                "membership_status": membership.status if membership else "NOT_APPLIED",
                "profile": {
                    "exists": profile is not None,
                    "legal_full_name": f"{user.first_name} {user.last_name}".strip(),
                    "professional_name": profile.professional_name if profile else f"{user.first_name} {user.last_name}".strip(),
                    "gender": profile.gender if profile else "",
                    "country": profile.country if profile else "",
                    "phone_contact": profile.phone_contact if profile else user.phone_number,
                    "supported_languages": profile.supported_languages if profile else ["Arabic", "English"],
                    "base_locations": profile.base_locations if profile else ["Makkah"],
                    "applied_services": profile.applied_services if profile else [],
                    "approved_services": profile.approved_services if profile else [],
                    "umrah_badal_experience": profile.umrah_badal_experience if profile else "",
                    "umrah_badal_video_acknowledged": profile.umrah_badal_video_acknowledged if profile else False,
                    "ziyarah_experience": profile.ziyarah_experience if profile else "",
                    "assistant_experience": profile.assistant_experience if profile else "",
                    "bio": profile.bio if profile else "",
                    "verification_status": profile.verification_status if profile else "NOT_APPLIED",
                },
                "reusable_documents": docs,
            }
        )

    def post(self, request):
        from core.intl_data import normalize_e164_phone, normalize_string_list

        user = request.user
        if _is_staff_or_admin(user):
            return Response({"detail": "Staff accounts cannot apply as Umrah providers."}, status=status.HTTP_403_FORBIDDEN)

        raw_services = request.data.get("services") or []
        if isinstance(raw_services, str):
            raw_services = [raw_services]
        services = [str(s).strip().upper() for s in raw_services if str(s).strip()]
        if not services or any(s not in self.VALID_SERVICES for s in services):
            return Response(
                {"services": "Select at least one service: Umrah Badal, Ziyarah, or Umrah Assistant."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        gender = str(request.data.get("gender") or "").strip().upper()
        if gender not in ("MALE", "FEMALE"):
            return Response({"gender": "Select Male or Female."}, status=status.HTTP_400_BAD_REQUEST)

        phone_raw = str(request.data.get("phone_contact") or "").strip()
        try:
            phone_e164 = normalize_e164_phone(phone_raw)
        except ValueError as exc:
            return Response({"phone_contact": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        if not phone_e164:
            return Response({"phone_contact": "A valid contact telephone number is required."}, status=status.HTTP_400_BAD_REQUEST)

        if "UMRAH_BADAL" in services and not bool(request.data.get("umrah_badal_video_acknowledged")):
            return Response(
                {"umrah_badal_video_acknowledged": "You must acknowledge the 4-stage Umrah Badal video evidence requirement."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            languages = normalize_string_list(request.data.get("supported_languages") or ["Arabic", "English"], max_items=20)
        except ValueError as exc:
            return Response({"supported_languages": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        base_locations = request.data.get("base_locations") or ["Makkah"]
        if not isinstance(base_locations, list) or not base_locations:
            base_locations = ["Makkah"]
        base_locations = [loc for loc in base_locations if loc in ("Makkah", "Madinah")] or ["Makkah"]

        professional_name = str(request.data.get("professional_name") or f"{user.first_name} {user.last_name}".strip() or user.username).strip()
        country = str(request.data.get("country") or "").strip()
        bio = str(request.data.get("bio") or "").strip()
        submit_now = bool(request.data.get("submit", True))

        doc_id = request.data.get("document_id")
        doc = PrivateDocument.objects.filter(pk=doc_id, owner=user).first() if doc_id else None

        with transaction.atomic():
            membership, _ = ProviderMembership.objects.get_or_create(
                user=user,
                division=Division.UMRAH,
                defaults={"status": ProviderMembership.Status.PENDING if submit_now else ProviderMembership.Status.DRAFT},
            )
            if submit_now and membership.status in {
                ProviderMembership.Status.DRAFT,
                ProviderMembership.Status.REJECTED,
                ProviderMembership.Status.INFO_REQUIRED,
            }:
                membership.status = ProviderMembership.Status.PENDING
                membership.save(update_fields=["status", "updated_at"])

            profile, created = ProviderProfile.objects.get_or_create(
                user=user,
                defaults={
                    "professional_name": professional_name,
                    "bio": bio,
                    "city": base_locations[0],
                    "base_locations": base_locations,
                    "supported_languages": languages,
                    "applied_services": services,
                    "gender": gender,
                    "country": country,
                    "phone_contact": phone_e164,
                    "umrah_badal_experience": str(request.data.get("umrah_badal_experience") or "").strip(),
                    "umrah_badal_video_acknowledged": bool(request.data.get("umrah_badal_video_acknowledged")),
                    "ziyarah_experience": str(request.data.get("ziyarah_experience") or "").strip(),
                    "assistant_experience": str(request.data.get("assistant_experience") or "").strip(),
                    "verification_status": ProviderProfile.VerificationStatus.PENDING,
                },
            )
            if not created:
                merged_applied = list(dict.fromkeys([*(profile.applied_services or []), *services]))
                profile.professional_name = professional_name
                profile.bio = bio
                profile.city = base_locations[0]
                profile.base_locations = base_locations
                profile.supported_languages = languages
                profile.applied_services = merged_applied
                profile.gender = gender
                profile.country = country
                profile.phone_contact = phone_e164
                profile.umrah_badal_experience = str(request.data.get("umrah_badal_experience") or profile.umrah_badal_experience).strip()
                profile.umrah_badal_video_acknowledged = bool(
                    request.data.get("umrah_badal_video_acknowledged") or profile.umrah_badal_video_acknowledged
                )
                profile.ziyarah_experience = str(request.data.get("ziyarah_experience") or profile.ziyarah_experience).strip()
                profile.assistant_experience = str(request.data.get("assistant_experience") or profile.assistant_experience).strip()
                profile.save()

            if submit_now and (doc or request.data.get("notes")):
                VerificationSubmission.objects.create(
                    membership=membership,
                    document=doc,
                    notes=str(request.data.get("notes") or "").strip(),
                    status=ProviderMembership.Status.PENDING,
                )

        return Response(
            {
                "membership_status": membership.status,
                "applied_services": profile.applied_services,
                "approved_services": profile.approved_services,
            },
            status=status.HTTP_201_CREATED if submit_now else status.HTTP_200_OK,
        )
