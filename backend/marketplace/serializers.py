import re

from rest_framework import serializers

from accounts.models import ProviderProfile
from accounts.serializers import resolve_provider_photo_url

from .models import ProviderAvailability, Review, Service

ALLOWED_SERVICE_CITY_SCOPES = {"MAKKAH", "MADINAH"}
ZIYARAH_PLACES_BY_CITY = {
    "MAKKAH": {
        "Masjid al-Haram",
        "Jabal al-Nour (Hira Cave)",
        "Jabal Thawr",
        "Jannat al-Mualla",
        "Mina",
        "Muzdalifah",
        "Arafat (Jabal al-Rahmah)",
        "Taif Cable Car",
    },
    "MADINAH": {
        "Al-Masjid an-Nabawi",
        "Quba Mosque",
        "Qiblatain Mosque",
        "Mount Uhud",
        "Baqi Cemetery",
        "Seven Mosques (Sab'a Masajid)",
        "Badr Battlefield",
        "Horse Riding (Madinah)",
        "Quad Biking (Madinah)",
    },
}


class ProviderDirectorySerializer(serializers.ModelSerializer):
    languages = serializers.ListField(source="supported_languages", read_only=True)
    services_count = serializers.IntegerField(read_only=True)
    profile_photo_url = serializers.SerializerMethodField()

    def get_profile_photo_url(self, obj):
        return resolve_provider_photo_url(self.context.get("request"), obj)

    class Meta:
        model = ProviderProfile
        fields = (
            "id",
            "professional_name",
            "bio",
            "city",
            "languages",
            "profile_photo_url",
            "years_experience",
            "rating_average",
            "total_reviews",
            "is_accepting_bookings",
            "verification_status",
            "services_count",
        )


class ServiceSerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)
    provider_rating = serializers.DecimalField(
        source="provider.rating_average", max_digits=3, decimal_places=2, read_only=True
    )
    provider_photo_url = serializers.SerializerMethodField()

    def get_provider_photo_url(self, obj):
        return resolve_provider_photo_url(self.context.get("request"), obj.provider)

    def validate(self, attrs):
        request = self.context.get("request")
        provider_profile = None
        if request and getattr(request, "user", None) and request.user.is_authenticated:
            provider_profile = getattr(request.user, "provider_profile", None)

        service_type = attrs.get("service_type")
        if service_type is None and self.instance is not None:
            service_type = self.instance.service_type

        if service_type == Service.ServiceType.UMRAH_BADAL:
            attrs["title"] = "Umrah Badal"
            attrs["ziyarah_places"] = []

        description = attrs.get("description")
        if description is None and self.instance is not None:
            description = self.instance.description
        description_text = str(description or "").strip()
        if not description_text:
            raise serializers.ValidationError({"description": "Description is required."})
        if re.search(r"(https?://|www\.)", description_text, flags=re.IGNORECASE):
            raise serializers.ValidationError({"description": "Links are not allowed in description."})
        if any(char.isdigit() for char in description_text):
            raise serializers.ValidationError({"description": "Numbers are not allowed in description."})

        languages = attrs.get("languages")
        if languages is None and self.instance is not None:
            languages = self.instance.languages
        if provider_profile is not None:
            allowed_languages = set(provider_profile.supported_languages or [])
            selected_languages = [str(item).strip() for item in (languages or []) if str(item).strip()]
            invalid_languages = [lang for lang in selected_languages if lang not in allowed_languages]
            if invalid_languages:
                raise serializers.ValidationError(
                    {
                        "languages": (
                            "Service languages must be chosen from provider supported languages. "
                            f"Invalid: {', '.join(invalid_languages)}"
                        )
                    }
                )

        ziyarah_places = attrs.get("ziyarah_places")
        if ziyarah_places is None and self.instance is not None:
            ziyarah_places = self.instance.ziyarah_places
        if service_type == Service.ServiceType.ZIYARAH_GUIDE:
            city_scope = attrs.get("city_scope")
            if city_scope is None and self.instance is not None:
                city_scope = self.instance.city_scope
            city_scope = str(city_scope or "").upper()
            allowed_places = ZIYARAH_PLACES_BY_CITY.get(city_scope, set())
            normalized_places = []
            for item in (ziyarah_places or []):
                place = str(item or "").strip()
                if place:
                    normalized_places.append(place)
            unique_places = list(dict.fromkeys(normalized_places))
            if not unique_places:
                raise serializers.ValidationError({"ziyarah_places": "Choose at least one ziyarah place."})
            invalid = [place for place in unique_places if place not in allowed_places]
            if invalid:
                raise serializers.ValidationError(
                    {"ziyarah_places": f"Invalid place(s) for {city_scope}: {', '.join(invalid)}"}
                )
            attrs["ziyarah_places"] = unique_places
        else:
            attrs["ziyarah_places"] = []

        attrs["currency"] = "USD"
        return attrs

    def validate_city_scope(self, value):
        scope = str(value or "").upper()
        if scope not in ALLOWED_SERVICE_CITY_SCOPES:
            raise serializers.ValidationError("Service location must be either MAKKAH or MADINAH.")
        return scope

    class Meta:
        model = Service
        fields = (
            "id",
            "provider",
            "provider_name",
            "provider_rating",
            "provider_photo_url",
            "service_type",
            "title",
            "description",
            "city_scope",
            "ziyarah_places",
            "languages",
            "price_amount",
            "currency",
            "duration_hours",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "provider",
            "provider_name",
            "provider_rating",
            "provider_photo_url",
            "created_at",
            "updated_at",
        )


class ReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.get_full_name", read_only=True)
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)

    class Meta:
        model = Review
        fields = (
            "id",
            "booking",
            "service",
            "provider",
            "provider_name",
            "customer",
            "customer_name",
            "rating",
            "comment",
            "is_public",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "provider", "provider_name", "customer", "customer_name", "created_at", "updated_at")


class ProviderAvailabilitySerializer(serializers.ModelSerializer):
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)

    def validate_city_scope(self, value):
        scope = str(value or "").upper()
        if scope not in ALLOWED_SERVICE_CITY_SCOPES:
            raise serializers.ValidationError("Availability location must be either MAKKAH or MADINAH.")
        return scope

    class Meta:
        model = ProviderAvailability
        fields = (
            "id",
            "provider",
            "provider_name",
            "service_type",
            "city_scope",
            "languages",
            "start_at",
            "end_at",
            "is_available",
            "booked_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "provider", "provider_name", "booked_by", "created_at", "updated_at")
