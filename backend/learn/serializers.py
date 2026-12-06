from decimal import Decimal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.contrib.auth import get_user_model
from rest_framework import serializers

from core.models import PrivateDocument

from .models import (
    LearningCategory,
    LessonOffer,
    TeacherApplicationAuditEvent,
    TeacherAvailabilityRule,
    TeacherBlockedDate,
    TeacherProfile,
    TeacherQualification,
)

User = get_user_model()


class LearningCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = LearningCategory
        fields = (
            "id",
            "slug",
            "name_en",
            "name_ar",
            "description_en",
            "description_ar",
            "image_path",
            "sort_order",
        )


class TeacherQualificationPublicSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeacherQualification
        fields = ("id", "title", "institution", "specialisation", "year")


class LessonOfferPublicSerializer(serializers.ModelSerializer):
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    category_name_en = serializers.CharField(source="category.name_en", read_only=True)
    category_name_ar = serializers.CharField(source="category.name_ar", read_only=True)

    class Meta:
        model = LessonOffer
        fields = (
            "id",
            "title",
            "category_slug",
            "category_name_en",
            "category_name_ar",
            "specialisation",
            "description",
            "learning_objectives",
            "learning_level",
            "intended_age_group",
            "teaching_language",
            "duration_minutes",
            "price_usd",
            "regular_unit_price_usd",
            "is_trial",
            "package_lessons_count",
            "package_expiry_days",
        )


class TeacherListPublicSerializer(serializers.ModelSerializer):
    subjects = LearningCategorySerializer(many=True, read_only=True)
    photo_url = serializers.SerializerMethodField()
    is_verified = serializers.SerializerMethodField()
    starting_price_usd = serializers.SerializerMethodField()
    starting_duration_minutes = serializers.SerializerMethodField()

    class Meta:
        model = TeacherProfile
        fields = (
            "id",
            "display_name",
            "headline",
            "bio",
            "country",
            "timezone",
            "spoken_languages",
            "specialisations",
            "gender",
            "years_experience",
            "photo_url",
            "subjects",
            "rating_average",
            "total_reviews",
            "starting_price_usd",
            "starting_duration_minutes",
            "is_verified",
        )

    def get_photo_url(self, obj: TeacherProfile) -> str:
        if obj.profile_photo:
            request = self.context.get("request")
            url = obj.profile_photo.url
            return request.build_absolute_uri(url) if request else url
        return obj.photo_url or ""

    def get_is_verified(self, obj: TeacherProfile) -> bool:
        return obj.membership.division == "LEARN" and obj.membership.status == "APPROVED"

    def _active_non_trial_offers(self, obj: TeacherProfile):
        offers = [o for o in obj.offers.all() if o.is_active and not o.is_archived]
        standard = [o for o in offers if not o.is_trial and not o.package_lessons_count]
        pool = standard or offers
        return sorted(pool, key=lambda o: o.price_usd)

    def get_starting_price_usd(self, obj: TeacherProfile):
        pool = self._active_non_trial_offers(obj)
        return f"{pool[0].price_usd:.2f}" if pool else None

    def get_starting_duration_minutes(self, obj: TeacherProfile):
        pool = self._active_non_trial_offers(obj)
        return pool[0].duration_minutes if pool else None


class TeacherDetailPublicSerializer(TeacherListPublicSerializer):
    qualifications = serializers.SerializerMethodField()
    offers = serializers.SerializerMethodField()

    class Meta(TeacherListPublicSerializer.Meta):
        fields = TeacherListPublicSerializer.Meta.fields + (
            "teaching_approach",
            "qualifications",
            "offers",
            "cancellation_policy",
        )

    def get_qualifications(self, obj: TeacherProfile):
        approved = [q for q in obj.qualifications.all() if q.is_public_approved]
        return TeacherQualificationPublicSerializer(approved, many=True).data

    def get_offers(self, obj: TeacherProfile):
        active = [o for o in obj.offers.all() if o.is_active and not o.is_archived]
        return LessonOfferPublicSerializer(active, many=True).data


class TeacherQualificationPrivateSerializer(serializers.ModelSerializer):
    supporting_document_id = serializers.UUIDField(
        source="supporting_document.id", read_only=True, allow_null=True
    )

    class Meta:
        model = TeacherQualification
        fields = (
            "id",
            "title",
            "institution",
            "specialisation",
            "year",
            "supporting_document",
            "supporting_document_id",
            "is_public_approved",
            "created_at",
        )
        read_only_fields = ("id", "is_public_approved", "created_at")

    def validate_supporting_document(self, doc):
        request = self.context.get("request")
        if doc and request and doc.owner_id != request.user.id:
            raise serializers.ValidationError("You can only attach your own private documents.")
        return doc


class TeacherOnboardingSerializer(serializers.ModelSerializer):
    subject_slugs = serializers.SlugRelatedField(
        source="subjects",
        many=True,
        slug_field="slug",
        queryset=LearningCategory.objects.filter(is_active=True),
        required=False,
    )
    subjects = LearningCategorySerializer(many=True, read_only=True)
    qualifications = TeacherQualificationPrivateSerializer(many=True, read_only=True)
    membership_status = serializers.CharField(source="membership.status", read_only=True)
    email = serializers.EmailField(source="membership.user.email", read_only=True)
    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = TeacherProfile
        fields = (
            "id",
            "email",
            "legal_name",
            "display_name",
            "headline",
            "bio",
            "teaching_approach",
            "country",
            "timezone",
            "phone_contact",
            "eligibility_country",
            "spoken_languages",
            "specialisations",
            "intended_age_groups",
            "gender",
            "years_experience",
            "subjects",
            "subject_slugs",
            "profile_photo",
            "photo_url",
            "cancellation_policy",
            "application_status",
            "application_reference",
            "membership_status",
            "child_teaching_approved",
            "terms_accepted_at",
            "submitted_at",
            "review_notes",
            "is_discoverable",
            "qualifications",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "application_status",
            "application_reference",
            "membership_status",
            "child_teaching_approved",
            "terms_accepted_at",
            "submitted_at",
            "review_notes",
            "created_at",
            "updated_at",
        )

    def get_photo_url(self, obj: TeacherProfile) -> str:
        if obj.profile_photo:
            request = self.context.get("request")
            url = obj.profile_photo.url
            return request.build_absolute_uri(url) if request else url
        return obj.photo_url or ""

    def validate_timezone(self, value):
        tz = str(value or "UTC").strip()
        try:
            ZoneInfo(tz)
        except ZoneInfoNotFoundError as exc:
            raise serializers.ValidationError("Enter a valid IANA timezone (e.g., UTC, Africa/Cairo, Europe/London).") from exc
        return tz

    def validate_phone_contact(self, value):
        from core.intl_data import normalize_e164_phone
        try:
            return normalize_e164_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_spoken_languages(self, value):
        from core.intl_data import normalize_string_list
        if not isinstance(value, list):
            raise serializers.ValidationError("Spoken languages must be a list.")
        try:
            return normalize_string_list(value, max_items=20, max_len=60)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_specialisations(self, value):
        from core.intl_data import normalize_string_list
        if not isinstance(value, list):
            raise serializers.ValidationError("Specialisations must be a list.")
        try:
            return normalize_string_list(value, max_items=25, max_len=60, block_contact_abuse=True)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class TeacherOfferManageSerializer(serializers.ModelSerializer):
    category_slug = serializers.SlugRelatedField(
        source="category",
        slug_field="slug",
        queryset=LearningCategory.objects.filter(is_active=True),
    )
    category_name_en = serializers.CharField(source="category.name_en", read_only=True)
    category_name_ar = serializers.CharField(source="category.name_ar", read_only=True)
    discount_percent = serializers.SerializerMethodField()

    class Meta:
        model = LessonOffer
        fields = (
            "id",
            "category_slug",
            "category_name_en",
            "category_name_ar",
            "title",
            "specialisation",
            "description",
            "learning_objectives",
            "learning_level",
            "intended_age_group",
            "teaching_language",
            "duration_minutes",
            "price_usd",
            "regular_unit_price_usd",
            "discount_percent",
            "is_trial",
            "package_lessons_count",
            "package_expiry_days",
            "is_active",
            "is_archived",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "is_archived", "created_at", "updated_at")

    def get_discount_percent(self, obj: LessonOffer):
        if obj.package_lessons_count and obj.regular_unit_price_usd and obj.regular_unit_price_usd > 0:
            regular_total = obj.regular_unit_price_usd * obj.package_lessons_count
            if regular_total > obj.price_usd:
                pct = ((regular_total - obj.price_usd) / regular_total) * Decimal("100")
                return int(pct.quantize(Decimal("1")))
        return None

    def validate(self, attrs):
        price = attrs.get("price_usd", getattr(self.instance, "price_usd", None))
        is_trial = attrs.get("is_trial", getattr(self.instance, "is_trial", False))
        pkg_count = attrs.get("package_lessons_count", getattr(self.instance, "package_lessons_count", None))
        regular_unit = attrs.get("regular_unit_price_usd", getattr(self.instance, "regular_unit_price_usd", None))

        if price is None:
            raise serializers.ValidationError({"price_usd": "Price is required."})
        if is_trial and Decimal(str(price)) < Decimal("0.00"):
            raise serializers.ValidationError({"price_usd": "Trial price cannot be negative."})
        if not is_trial and Decimal(str(price)) <= Decimal("0.00"):
            raise serializers.ValidationError({"price_usd": "Lesson price must be positive."})

        if pkg_count is not None:
            if pkg_count < 2:
                raise serializers.ValidationError({"package_lessons_count": "Packages must contain at least 2 lessons."})
            if regular_unit is not None:
                regular_total = Decimal(str(regular_unit)) * Decimal(pkg_count)
                if Decimal(str(price)) > regular_total:
                    raise serializers.ValidationError(
                        {"price_usd": "Package total price cannot exceed combined regular lesson price."}
                    )
        return attrs


class TeacherAvailabilityRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeacherAvailabilityRule
        fields = ("id", "day_of_week", "start_time", "end_time", "is_active", "created_at")
        read_only_fields = ("id", "created_at")

    def validate(self, attrs):
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start and end and start >= end:
            raise serializers.ValidationError("start_time must be before end_time.")
        return attrs


class TeacherBlockedDateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeacherBlockedDate
        fields = ("id", "date", "start_time", "end_time", "reason", "created_at")
        read_only_fields = ("id", "created_at")


class TeacherApplicationAuditEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeacherApplicationAuditEvent
        fields = ("id", "actor", "from_status", "to_status", "note", "created_at")


class StaffTeacherApplicationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="membership.user.email", read_only=True)
    membership_status = serializers.CharField(source="membership.status", read_only=True)
    qualifications = TeacherQualificationPrivateSerializer(many=True, read_only=True)
    audit_events = TeacherApplicationAuditEventSerializer(many=True, read_only=True)
    private_documents = serializers.SerializerMethodField()

    class Meta:
        model = TeacherProfile
        fields = (
            "id",
            "email",
            "legal_name",
            "display_name",
            "country",
            "timezone",
            "phone_contact",
            "eligibility_country",
            "bio",
            "teaching_approach",
            "spoken_languages",
            "specialisations",
            "intended_age_groups",
            "years_experience",
            "application_status",
            "application_reference",
            "membership_status",
            "child_teaching_approved",
            "is_discoverable",
            "terms_accepted_at",
            "submitted_at",
            "review_notes",
            "qualifications",
            "private_documents",
            "audit_events",
        )

    def get_private_documents(self, obj: TeacherProfile):
        docs = PrivateDocument.objects.filter(owner=obj.membership.user, division="LEARN")
        return [
            {
                "id": str(d.id),
                "category": d.category,
                "original_filename": d.original_filename,
                "size_bytes": d.size_bytes,
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ]
