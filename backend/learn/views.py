from decimal import Decimal, InvalidOperation

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Min, Q
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.finance import get_provider_balances
from core.models import (
    Division,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    SecurityAuditEvent,
    UserTwoFactorConfig,
)
from core.notifications import notify_division_event
from core.permissions import IsApprovedTeacherWith2FA, IsProviderAccount, IsStaffWithVerified2FA, IsStandardAccount
from notifications.models import Notification

from .availability import compute_teacher_availability_slots
from .models import (
    LearningCategory,
    LessonOffer,
    TeacherApplicationAuditEvent,
    TeacherAvailabilityRule,
    TeacherBlockedDate,
    TeacherProfile,
    TeacherQualification,
)
from .serializers import (
    LearningCategorySerializer,
    StaffTeacherApplicationSerializer,
    TeacherAvailabilityRuleSerializer,
    TeacherBlockedDateSerializer,
    TeacherDetailPublicSerializer,
    TeacherListPublicSerializer,
    TeacherOfferManageSerializer,
    TeacherOnboardingSerializer,
    TeacherQualificationPrivateSerializer,
)

User = get_user_model()


def _eligible_teacher_queryset():
    return (
        TeacherProfile.objects.filter(
            is_discoverable=True,
            membership__division=Division.LEARN,
            membership__status=ProviderMembership.Status.APPROVED,
        )
        .select_related("membership")
        .prefetch_related("subjects", "offers__category", "qualifications")
        .distinct()
    )


def _get_or_create_learn_teacher_for_provider(user: User) -> TeacherProfile:
    if user.is_staff or user.role == User.Role.ADMIN:
        raise PermissionDenied("Staff accounts cannot access Link Learn teacher onboarding.")
    membership, _ = ProviderMembership.objects.get_or_create(
        user=user,
        division=Division.LEARN,
        defaults={"status": ProviderMembership.Status.DRAFT},
    )
    profile, _ = TeacherProfile.objects.get_or_create(
        membership=membership,
        defaults={
            "display_name": (f"{user.first_name} {user.last_name}".strip() or user.username),
            "legal_name": f"{user.first_name} {user.last_name}".strip(),
        },
    )
    return profile


def _has_verified_2fa(user: User) -> bool:
    cfg = getattr(user, "two_factor_config", None)
    return bool(cfg and cfg.is_enabled)


def _compute_profile_completion(teacher: TeacherProfile) -> int:
    checks = [
        bool(teacher.legal_name.strip()),
        bool(teacher.display_name.strip()),
        bool(teacher.country.strip()),
        bool(teacher.bio.strip()),
        bool(teacher.spoken_languages),
        teacher.subjects.exists(),
        bool(teacher.profile_photo or teacher.photo_url),
        _has_verified_2fa(teacher.membership.user),
        teacher.terms_accepted_at is not None,
    ]
    return int(round((sum(1 for c in checks if c) / len(checks)) * 100))


class LearningCategoryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = LearningCategorySerializer
    queryset = LearningCategory.objects.filter(is_active=True)


class PublicTeacherViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [AllowAny]

    def get_serializer_class(self):
        if self.action == "retrieve":
            return TeacherDetailPublicSerializer
        return TeacherListPublicSerializer

    def get_queryset(self):
        qs = _eligible_teacher_queryset().annotate(
            min_offer_price=Coalesce(
                Min(
                    "offers__price_usd",
                    filter=Q(
                        offers__is_active=True,
                        offers__is_archived=False,
                        offers__is_trial=False,
                        offers__package_lessons_count__isnull=True,
                    ),
                ),
                Min("offers__price_usd", filter=Q(offers__is_active=True, offers__is_archived=False)),
            )
        )
        params = self.request.query_params

        query = str(params.get("q") or "").strip()
        if query:
            qs = qs.filter(
                Q(display_name__icontains=query)
                | Q(headline__icontains=query)
                | Q(bio__icontains=query)
                | Q(subjects__name_en__icontains=query)
            )

        category = str(params.get("category") or "").strip()
        if category:
            qs = qs.filter(subjects__slug=category)

        gender = str(params.get("gender") or "").strip().upper()
        if gender in {TeacherProfile.Gender.MALE, TeacherProfile.Gender.FEMALE}:
            qs = qs.filter(gender=gender)

        country = str(params.get("country") or "").strip()
        if country:
            from core.intl_data import country_filter_variants
            variants = country_filter_variants(country)
            c_q = Q()
            for v in variants:
                c_q |= Q(country__iexact=v)
            qs = qs.filter(c_q)

        language = str(params.get("language") or "").strip().lower()
        if language:
            matching_ids = [
                t.id
                for t in qs
                if any(str(lang).strip().lower() == language for lang in (t.spoken_languages or []))
            ]
            qs = qs.filter(id__in=matching_ids)

        min_price = params.get("min_price")
        if min_price not in (None, ""):
            try:
                qs = qs.filter(min_offer_price__gte=Decimal(str(min_price)))
            except (InvalidOperation, ValueError):
                pass

        max_price = params.get("max_price")
        if max_price not in (None, ""):
            try:
                qs = qs.filter(min_offer_price__lte=Decimal(str(max_price)))
            except (InvalidOperation, ValueError):
                pass

        min_rating = params.get("min_rating")
        if min_rating not in (None, ""):
            try:
                qs = qs.filter(rating_average__gte=Decimal(str(min_rating)))
            except (InvalidOperation, ValueError):
                pass

        ordering = str(params.get("ordering") or "").strip()
        if ordering == "price_asc":
            qs = qs.order_by("min_offer_price", "id")
        elif ordering == "price_desc":
            qs = qs.order_by("-min_offer_price", "id")
        elif ordering == "experience":
            qs = qs.order_by("-years_experience", "id")
        elif ordering == "rating":
            qs = qs.order_by("-rating_average", "-total_reviews", "id")
        else:
            qs = qs.order_by("-years_experience", "id")

        return qs.distinct()

    @action(detail=True, methods=["get"], url_path="availability")
    def availability(self, request, pk=None):
        teacher = self.get_object()
        viewer_tz = str(request.query_params.get("viewer_tz") or teacher.timezone or "UTC").strip()
        try:
            days = int(request.query_params.get("days") or 7)
        except (TypeError, ValueError):
            days = 7
        slots = compute_teacher_availability_slots(teacher, days=days, viewer_tz=viewer_tz)
        return Response(
            {
                "teacher_id": teacher.id,
                "teacher_timezone": teacher.timezone,
                "viewer_timezone": viewer_tz,
                "slots": slots,
            }
        )


class TeacherApplyRegisterView(APIView):
    """Path A onboarding: create a new PROVIDER account and initialize a Link Learn DRAFT application."""

    permission_classes = [AllowAny]
    throttle_scope = "signup"

    @transaction.atomic
    def post(self, request):
        email = str(request.data.get("email") or "").strip().lower()
        password = str(request.data.get("password") or "")
        legal_name = str(request.data.get("legal_name") or "").strip()
        display_name = str(request.data.get("display_name") or legal_name).strip()
        country = str(request.data.get("country") or "").strip()
        tz = str(request.data.get("timezone") or "UTC").strip()
        phone_contact = str(request.data.get("phone_contact") or "").strip()

        if not email or "@" not in email:
            raise ValidationError({"email": "A valid email address is required."})
        if not legal_name:
            raise ValidationError({"legal_name": "Legal name is required."})
        if User.objects.filter(email__iexact=email).exists():
            raise ValidationError({"email": "An account with this email already exists. Please sign in to apply."})

        try:
            validate_password(password)
        except DjangoValidationError as exc:
            raise ValidationError({"password": list(exc.messages)})

        base_username = email.split("@")[0][:24] or "teacher"
        username = base_username
        suffix = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}_{suffix}"
            suffix += 1

        parts = legal_name.split(" ", 1)
        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=parts[0][:150],
            last_name=(parts[1][:150] if len(parts) > 1 else ""),
            role=User.Role.PROVIDER,
        )
        UserTwoFactorConfig.objects.create(user=user, secret_key="", is_enabled=False, is_mandatory=True)

        membership = ProviderMembership.objects.create(
            user=user,
            division=Division.LEARN,
            status=ProviderMembership.Status.PENDING,
        )
        teacher = TeacherProfile.objects.create(
            membership=membership,
            legal_name=legal_name,
            display_name=display_name,
            country=country,
            timezone=tz,
            phone_contact=phone_contact,
            application_status=TeacherProfile.ApplicationStatus.DRAFT,
        )
        try:
            teacher.clean()
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict)
        teacher.save()

        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "role": user.role,
                },
                "onboarding": TeacherOnboardingSerializer(teacher, context={"request": request}).data,
            },
            status=status.HTTP_201_CREATED,
        )


class TeacherOnboardingView(APIView):
    """Path A & Path B: Retrieve or save draft steps for the authenticated standard user's Link Learn application."""

    permission_classes = [IsAuthenticated, IsStandardAccount]

    def get(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        data = TeacherOnboardingSerializer(teacher, context={"request": request}).data
        data["two_factor_enabled"] = _has_verified_2fa(request.user)
        data["profile_completion_percent"] = _compute_profile_completion(teacher)
        return Response(data)

    def patch(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        if teacher.application_status in {
            TeacherProfile.ApplicationStatus.SUSPENDED,
        }:
            raise PermissionDenied("Suspended applications cannot be modified.")
        serializer = TeacherOnboardingSerializer(
            teacher, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        # Never allow self-publishing during onboarding before approval
        if "is_discoverable" in serializer.validated_data and serializer.validated_data["is_discoverable"]:
            if teacher.membership.status != ProviderMembership.Status.APPROVED or not _has_verified_2fa(request.user):
                raise PermissionDenied("Profile cannot be published before Link Learn approval and 2FA verification.")
        serializer.save()
        data = serializer.data
        data["two_factor_enabled"] = _has_verified_2fa(request.user)
        data["profile_completion_percent"] = _compute_profile_completion(teacher)
        return Response(data)


class TeacherOnboardingSubmitView(APIView):
    permission_classes = [IsAuthenticated, IsStandardAccount]

    @transaction.atomic
    def post(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        if teacher.application_status in {
            TeacherProfile.ApplicationStatus.APPROVED,
            TeacherProfile.ApplicationStatus.SUSPENDED,
        }:
            raise ValidationError({"detail": f"Application cannot be submitted from status {teacher.application_status}."})

        accept_terms = bool(request.data.get("accept_terms"))
        if not accept_terms and not teacher.terms_accepted_at:
            raise ValidationError({"accept_terms": "You must accept the Link Learn provider terms before submitting."})
        if not _has_verified_2fa(request.user):
            raise ValidationError({"two_factor": "Mandatory two-factor authentication must be enabled before submitting."})
        if not teacher.legal_name.strip() or not teacher.display_name.strip():
            raise ValidationError({"detail": "Legal name and public display name are required."})
        if not teacher.country.strip():
            raise ValidationError({"country": "Country of residence is required."})
        if not teacher.bio.strip():
            raise ValidationError({"bio": "A teaching biography is required."})
        if not teacher.subjects.exists():
            raise ValidationError({"subject_slugs": "Select at least one teaching subject."})
        if not PrivateDocument.objects.filter(owner=request.user, division=Division.LEARN).exists():
            raise ValidationError({"documents": "Upload at least one verification document before submitting."})

        prev_status = teacher.application_status
        teacher.application_status = TeacherProfile.ApplicationStatus.SUBMITTED
        teacher.submitted_at = timezone.now()
        if accept_terms and not teacher.terms_accepted_at:
            teacher.terms_accepted_at = timezone.now()
        if not teacher.application_reference:
            teacher.application_reference = TeacherProfile.generate_reference()
        teacher.save()

        teacher.membership.status = ProviderMembership.Status.PENDING
        teacher.membership.save(update_fields=["status", "updated_at"])

        TeacherApplicationAuditEvent.objects.create(
            teacher=teacher,
            actor=request.user,
            from_status=prev_status,
            to_status=teacher.application_status,
            note="Application submitted by provider.",
        )
        notify_division_event(
            user=request.user,
            division=Division.LEARN,
            event_category="TEACHER_APPLICATION",
            title="Link Learn application submitted",
            body=f"Application {teacher.application_reference} has been received for manual review.",
            extra_metadata={"application_reference": teacher.application_reference},
        )
        return Response(TeacherOnboardingSerializer(teacher, context={"request": request}).data)


class StaffTeacherApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsStaffWithVerified2FA]
    serializer_class = StaffTeacherApplicationSerializer
    queryset = TeacherProfile.objects.select_related("membership", "membership__user").prefetch_related(
        "qualifications", "audit_events"
    )

    def _transition(self, request, pk, *, app_status: str, membership_status: str, note: str = "", child_approved=None):
        teacher = self.get_object()
        if teacher.membership.user_id == request.user.id:
            raise PermissionDenied("Staff cannot approve or review their own application.")
        prev = teacher.application_status
        teacher.application_status = app_status
        if note:
            teacher.review_notes = note
        if app_status in {TeacherProfile.ApplicationStatus.REJECTED, TeacherProfile.ApplicationStatus.SUSPENDED}:
            teacher.is_discoverable = False
            teacher.offers.filter(is_active=True).update(is_active=False)
        if child_approved is not None:
            teacher.child_teaching_approved = bool(child_approved)
        teacher.save()

        membership = teacher.membership
        membership.status = membership_status
        if membership_status == ProviderMembership.Status.APPROVED:
            membership.verified_at = timezone.now()
            membership.verified_by = request.user
        elif membership_status == ProviderMembership.Status.REJECTED:
            membership.rejection_reason = note
        membership.save()

        TeacherApplicationAuditEvent.objects.create(
            teacher=teacher,
            actor=request.user,
            from_status=prev,
            to_status=app_status,
            note=note,
        )
        SecurityAuditEvent.objects.create(
            actor=request.user,
            action=f"LEARN_TEACHER_{app_status}",
            target_type="teacher_profile",
            target_id=str(teacher.id),
            metadata={"reference": teacher.application_reference or "", "note": note},
        )
        notify_division_event(
            user=membership.user,
            division=Division.LEARN,
            event_category="TEACHER_APPLICATION",
            title=f"Link Learn application {app_status.replace('_', ' ').lower()}",
            body=note or f"Your Link Learn status is now {app_status}.",
            actor=request.user,
        )
        return Response(StaffTeacherApplicationSerializer(teacher, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        return self._transition(
            request,
            pk,
            app_status=TeacherProfile.ApplicationStatus.UNDER_REVIEW,
            membership_status=ProviderMembership.Status.UNDER_REVIEW,
            note=str(request.data.get("review_notes") or "").strip(),
        )

    @action(detail=True, methods=["post"], url_path="request-info")
    def request_info(self, request, pk=None):
        note = str(request.data.get("review_notes") or "").strip()
        if not note:
            raise ValidationError({"review_notes": "Explain what additional information is required."})
        return self._transition(
            request,
            pk,
            app_status=TeacherProfile.ApplicationStatus.INFO_REQUIRED,
            membership_status=ProviderMembership.Status.INFO_REQUIRED,
            note=note,
        )

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        child_approved = request.data.get("child_teaching_approved", False)
        resp = self._transition(
            request,
            pk,
            app_status=TeacherProfile.ApplicationStatus.APPROVED,
            membership_status=ProviderMembership.Status.APPROVED,
            note=str(request.data.get("review_notes") or "").strip(),
            child_approved=child_approved,
        )
        # Mark submitted qualifications public-approved if staff explicitly passes approve_qualification_ids
        qual_ids = request.data.get("approve_qualification_ids")
        if isinstance(qual_ids, list) and qual_ids:
            TeacherQualification.objects.filter(teacher_id=pk, id__in=qual_ids).update(is_public_approved=True)
        return resp

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        note = str(request.data.get("review_notes") or "").strip()
        if not note:
            raise ValidationError({"review_notes": "A rejection reason is required."})
        return self._transition(
            request,
            pk,
            app_status=TeacherProfile.ApplicationStatus.REJECTED,
            membership_status=ProviderMembership.Status.REJECTED,
            note=note,
        )

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        note = str(request.data.get("review_notes") or "").strip()
        return self._transition(
            request,
            pk,
            app_status=TeacherProfile.ApplicationStatus.SUSPENDED,
            membership_status=ProviderMembership.Status.SUSPENDED,
            note=note,
        )


class TeacherOverviewView(APIView):
    permission_classes = [IsAuthenticated, IsProviderAccount]

    def get(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        balances = get_provider_balances(request.user, division=Division.LEARN)
        divisions = list(
            ProviderMembership.objects.filter(user=request.user).values("division", "status")
        )
        notifications = list(
            Notification.objects.filter(user=request.user)
            .order_by("-created_at")[:5]
            .values("id", "title", "body", "is_read", "created_at")
        )
        return Response(
            {
                "teacher": TeacherOnboardingSerializer(teacher, context={"request": request}).data,
                "two_factor_enabled": _has_verified_2fa(request.user),
                "profile_completion_percent": _compute_profile_completion(teacher),
                "stats": {
                    "upcoming_lessons": 0,
                    "pending_requests": 0,
                    "completed_lessons": 0,
                    "active_students": 0,
                    "active_offers": teacher.offers.filter(is_active=True, is_archived=False).count(),
                },
                "balances": balances,
                "divisions": divisions,
                "notifications": notifications,
            }
        )


class TeacherProfileManageView(APIView):
    permission_classes = [IsAuthenticated, IsApprovedTeacherWith2FA]

    def get(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        return Response(TeacherOnboardingSerializer(teacher, context={"request": request}).data)

    def patch(self, request):
        teacher = _get_or_create_learn_teacher_for_provider(request.user)
        serializer = TeacherOnboardingSerializer(
            teacher, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class TeacherQualificationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsProviderAccount]
    serializer_class = TeacherQualificationPrivateSerializer
    pagination_class = None

    def get_queryset(self):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        return TeacherQualification.objects.filter(teacher=teacher)

    def perform_create(self, serializer):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        serializer.save(teacher=teacher, is_public_approved=False)


class TeacherOfferViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsApprovedTeacherWith2FA]
    serializer_class = TeacherOfferManageSerializer
    pagination_class = None

    def get_queryset(self):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        return LessonOffer.objects.filter(teacher=teacher, is_archived=False).select_related("category")

    def _guard_child_safeguarding(self, teacher: TeacherProfile, offer_data: dict, instance: LessonOffer = None):
        is_active = offer_data.get("is_active", instance.is_active if instance else True)
        age_group = offer_data.get("intended_age_group", instance.intended_age_group if instance else LessonOffer.AgeGroup.ADULTS)
        category = offer_data.get("category", instance.category if instance else None)
        if is_active and (age_group == LessonOffer.AgeGroup.KIDS or (category and category.slug == "kids-learning")):
            if not teacher.child_teaching_approved:
                raise PermissionDenied(
                    "Child-specific offerings remain disabled until child safeguarding screening is approved."
                )

    def perform_create(self, serializer):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        self._guard_child_safeguarding(teacher, serializer.validated_data)
        serializer.save(teacher=teacher)

    def perform_update(self, serializer):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        self._guard_child_safeguarding(teacher, serializer.validated_data, serializer.instance)
        serializer.save()

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        offer = self.get_object()
        self._guard_child_safeguarding(offer.teacher, {"is_active": True}, offer)
        offer.is_active = True
        offer.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(offer).data)

    @action(detail=True, methods=["post"])
    def unpublish(self, request, pk=None):
        offer = self.get_object()
        offer.is_active = False
        offer.save(update_fields=["is_active", "updated_at"])
        return Response(self.get_serializer(offer).data)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        offer = self.get_object()
        offer.is_active = False
        offer.is_archived = True
        offer.save(update_fields=["is_active", "is_archived", "updated_at"])
        return Response(self.get_serializer(offer).data)


class TeacherAvailabilityRuleViewSet(
    mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet
):
    permission_classes = [IsAuthenticated, IsApprovedTeacherWith2FA]
    serializer_class = TeacherAvailabilityRuleSerializer
    pagination_class = None

    def get_queryset(self):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        return TeacherAvailabilityRule.objects.filter(teacher=teacher)

    def perform_create(self, serializer):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        rule = TeacherAvailabilityRule(teacher=teacher, **serializer.validated_data)
        try:
            rule.clean()
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages[0]})
        serializer.save(teacher=teacher)


class TeacherBlockedDateViewSet(
    mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet
):
    permission_classes = [IsAuthenticated, IsApprovedTeacherWith2FA]
    serializer_class = TeacherBlockedDateSerializer
    pagination_class = None

    def get_queryset(self):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        return TeacherBlockedDate.objects.filter(teacher=teacher)

    def perform_create(self, serializer):
        teacher = _get_or_create_learn_teacher_for_provider(self.request.user)
        block = TeacherBlockedDate(teacher=teacher, **serializer.validated_data)
        try:
            block.clean()
        except DjangoValidationError as exc:
            raise ValidationError({"detail": exc.messages[0]})
        serializer.save(teacher=teacher)


class TeacherEarningsView(APIView):
    permission_classes = [IsAuthenticated, IsProviderAccount]

    def get(self, request):
        balances = get_provider_balances(request.user, division=Division.LEARN)
        entries = list(
            LedgerEntry.objects.filter(provider=request.user, division=Division.LEARN)
            .order_by("-created_at")[:50]
            .values(
                "id",
                "order_reference",
                "entry_type",
                "balance_bucket",
                "amount",
                "currency",
                "created_at",
            )
        )
        return Response(
            {
                "division": Division.LEARN,
                "commission_rate": "0.08",
                "provider_net_rate": "0.92",
                "balances": balances,
                "transactions": entries,
            }
        )
