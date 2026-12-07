from __future__ import annotations

import uuid
from decimal import Decimal
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone as dj_timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.finance import get_provider_balances, request_withdrawal
from core.models import Division, PrivateDocument, ProviderMembership, WithdrawalRequest
from core.permissions import IsProviderAccount, IsStandardAccount

from .models import (
    OrderDeliverable,
    OrderInterventionRequest,
    OrderMilestone,
    ProfessionalProfile,
    QuotationOffer,
    QuotationRequest,
    RequestCategory,
    RequestMessage,
    RequestOrder,
    RequestPackage,
    RequestReview,
    RequestService,
)
from .services import (
    RequestsError,
    accept_quotation_offer,
    approve_order_completion,
    create_direct_order,
    initiate_order_checkout,
    provider_respond_order,
    request_order_revision,
    request_stalled_intervention,
    submit_order_deliverable,
)


def _approved_requests_provider(user) -> ProfessionalProfile | None:
    return ProfessionalProfile.objects.filter(
        membership__user=user,
        membership__division=Division.REQUESTS,
        application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
    ).first()


class RequestCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = RequestCategory
        fields = ["id", "slug", "name_en", "name_ar", "description_en", "description_ar", "sort_order"]


class RequestPackageSerializer(serializers.ModelSerializer):
    class Meta:
        model = RequestPackage
        fields = ["id", "name", "description", "deliverables_summary", "price_usd", "delivery_days", "included_revisions"]


class RequestServiceSerializer(serializers.ModelSerializer):
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    category_name_en = serializers.CharField(source="category.name_en", read_only=True)
    category_name_ar = serializers.CharField(source="category.name_ar", read_only=True)
    provider_id = serializers.IntegerField(source="provider.id", read_only=True)
    provider_name = serializers.CharField(source="provider.display_name", read_only=True)
    provider_type = serializers.CharField(source="provider.provider_type", read_only=True)
    provider_headline = serializers.CharField(source="provider.headline", read_only=True)
    provider_country = serializers.CharField(source="provider.country", read_only=True)
    provider_languages = serializers.JSONField(source="provider.languages", read_only=True)
    provider_supports_remote = serializers.BooleanField(source="provider.supports_remote", read_only=True)
    provider_rating = serializers.DecimalField(source="provider.rating_average", max_digits=3, decimal_places=2, read_only=True)
    provider_total_reviews = serializers.IntegerField(source="provider.total_reviews", read_only=True)
    packages = RequestPackageSerializer(many=True, read_only=True)

    class Meta:
        model = RequestService
        fields = [
            "id",
            "provider_id",
            "provider_name",
            "provider_type",
            "provider_headline",
            "provider_country",
            "provider_languages",
            "provider_supports_remote",
            "provider_rating",
            "provider_total_reviews",
            "category_slug",
            "category_name_en",
            "category_name_ar",
            "title",
            "description",
            "base_price_usd",
            "delivery_days",
            "included_revisions",
            "supports_onsite_saudi",
            "packages",
        ]


class PublicReviewSerializer(serializers.ModelSerializer):
    reviewer_name = serializers.SerializerMethodField()

    class Meta:
        model = RequestReview
        fields = ["id", "rating", "comment", "reviewer_name", "created_at"]

    def get_reviewer_name(self, obj: RequestReview) -> str:
        full = f"{obj.customer.first_name} {obj.customer.last_name}".strip()
        return full or obj.customer.username


class PublicProfessionalSerializer(serializers.ModelSerializer):
    services = RequestServiceSerializer(many=True, read_only=True)
    reviews = serializers.SerializerMethodField()

    class Meta:
        model = ProfessionalProfile
        fields = [
            "id",
            "provider_type",
            "display_name",
            "business_name",
            "headline",
            "bio",
            "country",
            "languages",
            "skills",
            "years_experience",
            "supports_remote",
            "supports_onsite_saudi",
            "portfolio_images",
            "rating_average",
            "total_reviews",
            "services",
            "reviews",
        ]

    def get_reviews(self, obj: ProfessionalProfile):
        qs = RequestReview.objects.filter(provider=obj).select_related("customer").order_by("-created_at")[:12]
        return PublicReviewSerializer(qs, many=True).data


class OrderDeliverableSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderDeliverable
        fields = ["id", "version", "summary", "attachment_id", "created_at"]


class OrderMilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderMilestone
        fields = ["id", "title", "description", "sort_order", "is_completed", "completed_at"]


class RequestOrderSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source="provider.display_name", read_only=True)
    customer_name = serializers.SerializerMethodField()
    deliverables = OrderDeliverableSerializer(many=True, read_only=True)
    milestones = OrderMilestoneSerializer(many=True, read_only=True)

    class Meta:
        model = RequestOrder
        fields = [
            "id",
            "customer_id",
            "customer_name",
            "provider_id",
            "provider_name",
            "order_status",
            "payment_status",
            "pricing_policy_version",
            "settlement_status",
            "title_snapshot",
            "scope_snapshot",
            "requirements_submitted",
            "is_onsite_saudi",
            "currency",
            "gross_amount_usd",
            "platform_fee_usd",
            "provider_share_usd",
            "delivery_days",
            "included_revisions",
            "revisions_used",
            "acceptance_deadline_at",
            "payment_deadline_at",
            "delivery_due_at",
            "delivered_at",
            "approved_at",
            "settlement_eligible_at",
            "intervention_eligible_at",
            "deliverables",
            "milestones",
            "created_at",
        ]

    def get_customer_name(self, obj):
        return obj.customer.get_full_name() or obj.customer.email


class PublicRequestCategoryListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(RequestCategorySerializer(RequestCategory.objects.filter(is_active=True), many=True).data)


class PublicRequestServiceListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = RequestService.objects.filter(
            is_active=True,
            is_archived=False,
            provider__application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            provider__is_discoverable=True,
        ).select_related("category", "provider").prefetch_related("packages")

        cat = request.query_params.get("category")
        if cat:
            qs = qs.filter(category__slug=cat)
        q = request.query_params.get("q")
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q) | Q(provider__display_name__icontains=q))
        try:
            min_p = request.query_params.get("min_price")
            if min_p:
                qs = qs.filter(base_price_usd__gte=Decimal(min_p))
            max_p = request.query_params.get("max_price")
            if max_p:
                qs = qs.filter(base_price_usd__lte=Decimal(max_p))
            max_days = request.query_params.get("max_days")
            if max_days:
                qs = qs.filter(delivery_days__lte=int(max_days))
            min_rating = request.query_params.get("min_rating")
            if min_rating:
                qs = qs.filter(provider__rating_average__gte=Decimal(min_rating))
        except (ValueError, TypeError, ArithmeticError):
            return Response({"detail": "Invalid numeric filter value."}, status=status.HTTP_400_BAD_REQUEST)

        ptype = request.query_params.get("provider_type")
        if ptype:
            qs = qs.filter(provider__provider_type=ptype.upper())
        country = request.query_params.get("country")
        if country:
            qs = qs.filter(provider__country__icontains=country.strip())
        language = request.query_params.get("language")
        if language:
            qs = qs.filter(provider__languages__icontains=language.strip())
        service_mode = (request.query_params.get("service_mode") or "").lower()
        if request.query_params.get("onsite_saudi") == "true" or service_mode == "onsite_saudi":
            qs = qs.filter(supports_onsite_saudi=True)
        elif request.query_params.get("remote") == "true" or service_mode == "remote":
            qs = qs.filter(provider__supports_remote=True)

        return Response(RequestServiceSerializer(qs, many=True).data)


class PublicRequestServiceDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk: int):
        svc = get_object_or_404(
            RequestService.objects.select_related("category", "provider").prefetch_related("packages"),
            pk=pk,
            is_active=True,
            is_archived=False,
            provider__application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            provider__is_discoverable=True,
        )
        data = RequestServiceSerializer(svc).data
        prof = svc.provider
        reviews = RequestReview.objects.filter(provider=prof).select_related("customer").order_by("-created_at")[:12]
        data["provider"] = {
            "id": prof.id,
            "provider_type": prof.provider_type,
            "display_name": prof.display_name,
            "business_name": prof.business_name,
            "headline": prof.headline,
            "bio": prof.bio,
            "country": prof.country,
            "languages": prof.languages,
            "skills": prof.skills,
            "years_experience": prof.years_experience,
            "supports_remote": prof.supports_remote,
            "supports_onsite_saudi": prof.supports_onsite_saudi,
            "portfolio_images": prof.portfolio_images,
            "rating_average": str(prof.rating_average),
            "total_reviews": prof.total_reviews,
        }
        data["reviews"] = PublicReviewSerializer(reviews, many=True).data
        return Response(data)


class PublicProfessionalDetailView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pk: int):
        prof = get_object_or_404(
            ProfessionalProfile.objects.prefetch_related("services", "services__packages", "services__category"),
            pk=pk,
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        return Response(PublicProfessionalSerializer(prof).data)


class ProviderRequestsProfileView(APIView):
    permission_classes = [IsStandardAccount]

    def get(self, request):
        membership = ProviderMembership.objects.filter(user=request.user, division=Division.REQUESTS).first()
        prof = getattr(membership, "professional_profile", None) if membership else None
        if not prof:
            return Response({"exists": False})
        return Response(
            {
                "exists": True,
                "id": prof.id,
                "application_status": prof.application_status,
                "is_discoverable": prof.is_discoverable,
                "provider_type": prof.provider_type,
                "display_name": prof.display_name,
                "business_name": prof.business_name,
                "headline": prof.headline,
                "country": prof.country,
                "languages": prof.languages,
                "skills": prof.skills,
                "supports_remote": prof.supports_remote,
                "supports_onsite_saudi": prof.supports_onsite_saudi,
            }
        )

    def post(self, request):
        from core.intl_data import normalize_string_list
        languages = prof_langs = None
        skills = prof_skills = None
        if "languages" in request.data and isinstance(request.data["languages"], list):
            try:
                prof_langs = normalize_string_list(request.data["languages"], max_items=20, max_len=60)
            except ValueError as exc:
                return Response({"languages": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        if "skills" in request.data and isinstance(request.data["skills"], list):
            try:
                prof_skills = normalize_string_list(request.data["skills"], max_items=25, max_len=60, block_contact_abuse=True)
            except ValueError as exc:
                return Response({"skills": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        membership, _ = ProviderMembership.objects.get_or_create(
            user=request.user,
            division=Division.REQUESTS,
            defaults={"status": ProviderMembership.Status.PENDING},
        )
        prof, created = ProfessionalProfile.objects.get_or_create(
            membership=membership,
            defaults={
                "display_name": request.data.get("display_name") or request.user.get_full_name() or request.user.email,
                "provider_type": request.data.get("provider_type", ProfessionalProfile.ProviderType.INDIVIDUAL),
                "business_name": request.data.get("business_name", ""),
                "business_registration_number": request.data.get("business_registration_number", ""),
                "headline": request.data.get("headline", ""),
                "bio": request.data.get("bio", ""),
                "country": request.data.get("country", ""),
                "languages": prof_langs or [],
                "skills": prof_skills or [],
                "supports_onsite_saudi": bool(request.data.get("supports_onsite_saudi", False)),
                "application_reference": ProfessionalProfile.generate_reference(),
                "application_status": ProfessionalProfile.ApplicationStatus.SUBMITTED,
            },
        )
        if not created:
            for k in ("display_name", "headline", "bio", "country", "business_name"):
                if k in request.data:
                    setattr(prof, k, request.data[k])
            if prof_langs is not None:
                prof.languages = prof_langs
            if prof_skills is not None:
                prof.skills = prof_skills
            prof.save()
        return Response({"id": prof.id, "application_status": prof.application_status}, status=status.HTTP_201_CREATED if created else 200)


class ProviderRequestServiceListCreateView(APIView):
    permission_classes = [IsProviderAccount]

    def get(self, request):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        return Response(RequestServiceSerializer(prof.services.all(), many=True).data)

    def post(self, request):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        cat = get_object_or_404(RequestCategory, slug=request.data.get("category_slug"))
        svc = RequestService.objects.create(
            provider=prof,
            category=cat,
            title=request.data["title"],
            description=request.data.get("description", ""),
            base_price_usd=Decimal(str(request.data["base_price_usd"])),
            delivery_days=int(request.data.get("delivery_days", 7)),
            included_revisions=int(request.data.get("included_revisions", 2)),
            supports_onsite_saudi=bool(request.data.get("supports_onsite_saudi", False)),
        )
        return Response(RequestServiceSerializer(svc).data, status=status.HTTP_201_CREATED)


class ProviderRequestPackageCreateView(APIView):
    permission_classes = [IsProviderAccount]

    def post(self, request, pk: int):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        svc = get_object_or_404(RequestService, pk=pk, provider=prof)
        pkg = RequestPackage.objects.create(
            service=svc,
            name=request.data["name"],
            description=request.data.get("description", ""),
            deliverables_summary=request.data.get("deliverables_summary", ""),
            price_usd=Decimal(str(request.data["price_usd"])),
            delivery_days=int(request.data.get("delivery_days", svc.delivery_days)),
            included_revisions=int(request.data.get("included_revisions", svc.included_revisions)),
        )
        return Response(RequestPackageSerializer(pkg).data, status=status.HTTP_201_CREATED)


class QuotationRequestListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = QuotationRequest.objects.filter(customer=request.user).select_related("provider").prefetch_related("offers")
        return Response(
            [
                {
                    "id": q.id,
                    "title": q.title,
                    "provider_name": q.provider.display_name,
                    "status": q.status,
                    "offers": [
                        {
                            "id": o.id,
                            "fixed_price_usd": str(o.fixed_price_usd),
                            "delivery_days": o.delivery_days,
                            "included_revisions": o.included_revisions,
                            "scope_summary": o.scope_summary,
                            "deliverables": o.deliverables,
                            "status": o.status,
                            "expires_at": o.expires_at,
                        }
                        for o in q.offers.all()
                    ],
                }
                for q in qs
            ]
        )

    def post(self, request):
        if request.user.is_staff or request.user.role == "ADMIN":
            return Response({"detail": "Staff accounts cannot submit customer quotation requests."}, status=status.HTTP_403_FORBIDDEN)
        provider_id = request.data.get("provider_id")
        service_id = request.data.get("service_id")
        if provider_id:
            provider = get_object_or_404(
                ProfessionalProfile,
                pk=provider_id,
                application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            )
        elif service_id:
            svc = get_object_or_404(
                RequestService.objects.select_related("provider"),
                pk=service_id,
                is_active=True,
                provider__application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            )
            provider = svc.provider
        else:
            return Response({"detail": "provider_id or service_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        if provider.user_id == request.user.id:
            return Response({"detail": "You cannot request a quotation from yourself."}, status=status.HTTP_400_BAD_REQUEST)
        if provider.membership.status != ProviderMembership.Status.APPROVED:
            return Response({"detail": "This provider is not currently approved."}, status=status.HTTP_400_BAD_REQUEST)

        reqs_text = str(request.data.get("requirements") or request.data.get("description") or "").strip()
        budget_raw = request.data.get("budget_hint_usd") or request.data.get("budget_usd")
        qr = QuotationRequest.objects.create(
            customer=request.user,
            provider=provider,
            service_id=service_id,
            title=request.data["title"],
            requirements=reqs_text,
            budget_hint_usd=Decimal(str(budget_raw)) if budget_raw else None,
            target_delivery_days=int(request.data.get("target_delivery_days", 14)),
            is_onsite_saudi=bool(request.data.get("is_onsite_saudi", False)),
        )
        return Response({"id": qr.id, "title": qr.title, "budget_usd": str(qr.budget_hint_usd or ""), "status": qr.status}, status=status.HTTP_201_CREATED)


class ProviderQuotationListView(APIView):
    permission_classes = [IsProviderAccount]

    def get(self, request):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        qs = QuotationRequest.objects.filter(provider=prof).select_related("customer").prefetch_related("offers")
        return Response(
            [
                {
                    "id": q.id,
                    "customer_name": q.customer.get_full_name() or q.customer.email,
                    "title": q.title,
                    "requirements": q.requirements,
                    "budget_hint_usd": str(q.budget_hint_usd) if q.budget_hint_usd else None,
                    "target_delivery_days": q.target_delivery_days,
                    "status": q.status,
                    "offers": [
                        {
                            "id": o.id,
                            "fixed_price_usd": str(o.fixed_price_usd),
                            "delivery_days": o.delivery_days,
                            "status": o.status,
                        }
                        for o in q.offers.all()
                    ],
                }
                for q in qs
            ]
        )


class ProviderQuotationOfferCreateView(APIView):
    permission_classes = [IsProviderAccount]

    def post(self, request, pk: int):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        qr = get_object_or_404(QuotationRequest, pk=pk, provider=prof)
        from datetime import timedelta

        offer = QuotationOffer.objects.create(
            quotation_request=qr,
            provider=prof,
            scope_summary=request.data["scope_summary"],
            deliverables=request.data["deliverables"],
            fixed_price_usd=Decimal(str(request.data["fixed_price_usd"])),
            delivery_days=int(request.data["delivery_days"]),
            included_revisions=int(request.data.get("included_revisions", 2)),
            expires_at=dj_timezone.now() + timedelta(days=int(request.data.get("valid_days", 7))),
        )
        qr.status = QuotationRequest.Status.QUOTED
        qr.save(update_fields=["status", "updated_at"])
        return Response({"id": offer.id, "status": offer.status}, status=status.HTTP_201_CREATED)


class QuotationOfferAcceptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        offer = get_object_or_404(QuotationOffer.objects.select_related("quotation_request", "provider"), pk=pk)
        try:
            order = accept_quotation_offer(offer=offer, customer=request.user)
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(RequestOrderSerializer(order).data, status=status.HTTP_201_CREATED)


class CustomerOrderListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = RequestOrder.objects.filter(customer=request.user).select_related("provider", "customer").prefetch_related("deliverables", "milestones")
        return Response(RequestOrderSerializer(qs, many=True).data)

    def post(self, request):
        svc = get_object_or_404(RequestService.objects.select_related("provider"), pk=request.data["service_id"])
        pkg = get_object_or_404(RequestPackage, pk=request.data["package_id"]) if request.data.get("package_id") else None
        try:
            order = create_direct_order(
                customer=request.user,
                service=svc,
                package=pkg,
                requirements=request.data.get("requirements", ""),
                is_onsite_saudi=bool(request.data.get("is_onsite_saudi", False)),
                idempotency_key=request.data.get("idempotency_key") or None,
            )
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(RequestOrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        order = get_object_or_404(
            RequestOrder.objects.select_related("provider", "provider__membership__user", "customer").prefetch_related("deliverables", "milestones"),
            pk=pk,
        )
        if request.user.id not in (order.customer_id, order.provider.user_id) and not (
            getattr(request.user, "is_staff", False) or getattr(request.user, "role", "") == "ADMIN"
        ):
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        return Response(RequestOrderSerializer(order).data)


class OrderCheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        try:
            return Response(initiate_order_checkout(order=order, customer=request.user))
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)


class OrderRevisionView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        try:
            rev = request_order_revision(order=order, customer=request.user, reason=request.data.get("reason", ""))
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response({"id": rev.id, "revisions_used": order.revisions_used + 1}, status=status.HTTP_201_CREATED)


class OrderApproveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        try:
            updated = approve_order_completion(order=order, customer=request.user)
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(RequestOrderSerializer(updated).data)


class OrderMilestoneListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk: int):
        order = get_object_or_404(RequestOrder.objects.select_related("provider", "provider__membership__user"), pk=pk)
        if request.user.id not in (order.customer_id, order.provider.user_id) and not (
            getattr(request.user, "is_staff", False) or getattr(request.user, "role", "") == "ADMIN"
        ):
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        return Response(OrderMilestoneSerializer(order.milestones.all(), many=True).data)

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder.objects.select_related("provider", "provider__membership__user"), pk=pk)
        if request.user.id != order.provider.user_id:
            return Response({"detail": "Only the assigned provider can add progress milestones."}, status=status.HTTP_403_FORBIDDEN)
        if order.payment_status not in (
            RequestOrder.PaymentStatus.PAID,
            RequestOrder.PaymentStatus.DIRECT_PAYMENT,
        ):
            return Response({"detail": "Milestones open after order confirmation."}, status=status.HTTP_409_CONFLICT)
        m = OrderMilestone.objects.create(
            order=order,
            title=request.data["title"],
            description=request.data.get("description", ""),
            sort_order=order.milestones.count() + 1,
        )
        return Response(OrderMilestoneSerializer(m).data, status=status.HTTP_201_CREATED)


class OrderMilestoneToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int, mid: int):
        order = get_object_or_404(RequestOrder.objects.select_related("provider", "provider__membership__user"), pk=pk)
        if request.user.id != order.provider.user_id:
            return Response({"detail": "Only the assigned provider can update progress milestones."}, status=status.HTTP_403_FORBIDDEN)
        m = get_object_or_404(OrderMilestone, pk=mid, order=order)
        m.is_completed = not m.is_completed
        m.completed_at = dj_timezone.now() if m.is_completed else None
        m.save(update_fields=["is_completed", "completed_at"])
        return Response(OrderMilestoneSerializer(m).data)


class OrderMessageListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def _get_order(self, pk: int, user):
        order = get_object_or_404(RequestOrder.objects.select_related("provider", "provider__membership__user"), pk=pk)
        if user.id not in (order.customer_id, order.provider.user_id):
            return None
        return order

    def _is_messaging_unlocked(self, order) -> bool:
        if order.payment_status == RequestOrder.PaymentStatus.PAID:
            return True
        if order.payment_status == RequestOrder.PaymentStatus.DIRECT_PAYMENT:
            return order.order_status not in (
                RequestOrder.OrderStatus.REQUESTED,
                RequestOrder.OrderStatus.REJECTED,
                RequestOrder.OrderStatus.CANCELLED,
            )
        return False

    def get(self, request, pk: int):
        order = self._get_order(pk, request.user)
        if not order:
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        if not self._is_messaging_unlocked(order):
            return Response({"detail": "Order workspace messaging opens once the provider accepts the order."}, status=status.HTTP_403_FORBIDDEN)
        return Response([{"id": m.id, "sender_id": m.sender_id, "body": m.body, "created_at": m.created_at} for m in order.messages.all()])

    def post(self, request, pk: int):
        order = self._get_order(pk, request.user)
        if not order:
            return Response({"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN)
        if not self._is_messaging_unlocked(order):
            return Response({"detail": "Order workspace messaging opens once the provider accepts the order."}, status=status.HTTP_403_FORBIDDEN)
        msg = RequestMessage.objects.create(order=order, sender=request.user, body=request.data["body"])
        return Response({"id": msg.id, "body": msg.body, "created_at": msg.created_at}, status=status.HTTP_201_CREATED)


class OrderReviewCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder.objects.select_related("provider"), pk=pk)
        if order.customer_id != request.user.id:
            return Response({"detail": "Only the order customer can review."}, status=status.HTTP_403_FORBIDDEN)
        if order.order_status != RequestOrder.OrderStatus.COMPLETED:
            return Response({"detail": "Reviews require completed order."}, status=status.HTTP_409_CONFLICT)
        if RequestReview.objects.filter(order=order).exists():
            return Response({"detail": "Already reviewed."}, status=status.HTTP_409_CONFLICT)
        with transaction.atomic():
            rev = RequestReview.objects.create(
                order=order,
                customer=request.user,
                provider=order.provider,
                rating=int(request.data["rating"]),
                comment=request.data.get("comment", ""),
            )
            agg = RequestReview.objects.filter(provider=order.provider).aggregate(avg=Avg("rating"), cnt=Count("id"))
            prof = ProfessionalProfile.objects.select_for_update().get(pk=order.provider_id)
            prof.total_reviews = int(agg["cnt"] or 0)
            prof.rating_average = Decimal(str(round(float(agg["avg"] or 0), 2))) if prof.total_reviews else None
            prof.save(update_fields=["total_reviews", "rating_average", "updated_at"])
        return Response({"id": rev.id, "rating": rev.rating}, status=status.HTTP_201_CREATED)


class ProviderOrderListView(APIView):
    permission_classes = [IsProviderAccount]

    def get(self, request):
        prof = _approved_requests_provider(request.user)
        if not prof:
            return Response({"detail": "Approved Link Requests provider membership required."}, status=status.HTTP_403_FORBIDDEN)
        qs = RequestOrder.objects.filter(provider=prof).select_related("provider", "customer").prefetch_related("deliverables", "milestones")
        return Response(RequestOrderSerializer(qs, many=True).data)


class ProviderOrderRespondView(APIView):
    permission_classes = [IsProviderAccount]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        try:
            updated = provider_respond_order(order=order, provider_user=request.user, accept=bool(request.data.get("accept")))
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(RequestOrderSerializer(updated).data)


class ProviderOrderDeliverView(APIView):
    permission_classes = [IsProviderAccount]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        att = get_object_or_404(PrivateDocument, pk=request.data["attachment_id"], owner=request.user) if request.data.get("attachment_id") else None
        try:
            deliv = submit_order_deliverable(order=order, provider_user=request.user, summary=request.data["summary"], attachment=att)
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response(OrderDeliverableSerializer(deliv).data, status=status.HTTP_201_CREATED)


class ProviderOrderInterventionView(APIView):
    permission_classes = [IsProviderAccount]

    def post(self, request, pk: int):
        order = get_object_or_404(RequestOrder, pk=pk)
        try:
            req = request_stalled_intervention(order=order, provider_user=request.user, reason=request.data.get("reason", "7 days elapsed"))
        except RequestsError as exc:
            return Response({"detail": str(exc)}, status=exc.status_code)
        return Response({"id": req.id, "status": req.status}, status=status.HTTP_201_CREATED)


class ProviderRequestsWithdrawalView(APIView):
    permission_classes = [IsProviderAccount]

    def get(self, request):
        bal = get_provider_balances(request.user, Division.REQUESTS)
        rows = WithdrawalRequest.objects.filter(provider=request.user, division=Division.REQUESTS).order_by("-created_at")
        return Response({"balances": bal, "results": [{"id": r.id, "amount": str(r.amount), "status": r.status} for r in rows]})

    def post(self, request):
        try:
            amt = Decimal(str(request.data.get("amount_usd") or "0"))
        except Exception:
            return Response({"detail": "Invalid withdrawal amount."}, status=400)
        idem = str(request.data.get("idempotency_key") or f"req-wd-{request.user.id}-{uuid.uuid4().hex[:12]}").strip()
        try:
            with transaction.atomic():
                wr = request_withdrawal(
                    provider=request.user,
                    division=Division.REQUESTS,
                    amount=amt,
                    idempotency_key=idem,
                    payout_method=str(request.data.get("payout_method") or "").strip(),
                    currency="USD",
                )
        except DjangoValidationError as exc:
            msg = exc.messages[0] if getattr(exc, "messages", None) else str(exc)
            return Response({"detail": msg}, status=400)
        return Response({"id": wr.id, "amount": str(wr.amount), "status": wr.status}, status=status.HTTP_201_CREATED)
