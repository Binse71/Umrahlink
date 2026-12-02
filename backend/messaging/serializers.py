from rest_framework import serializers

from .models import BookingThread, Message


class BookingThreadSerializer(serializers.ModelSerializer):
    booking_reference = serializers.CharField(source="booking.public_reference", read_only=True)
    provider_name = serializers.CharField(source="provider.professional_name", read_only=True)

    class Meta:
        model = BookingThread
        fields = (
            "id",
            "booking",
            "booking_reference",
            "customer",
            "provider",
            "provider_name",
            "is_closed",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            # Allow viewset create() to use get_or_create() without tripping the
            # automatic unique validator from OneToOneField(booking).
            "booking": {"validators": []},
        }
        read_only_fields = (
            "id",
            "booking_reference",
            "customer",
            "provider",
            "provider_name",
            "created_at",
            "updated_at",
        )


class MessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.get_full_name", read_only=True)

    class Meta:
        model = Message
        fields = ("id", "thread", "sender", "sender_name", "body", "read_at", "created_at")
        read_only_fields = ("id", "sender", "sender_name", "read_at", "created_at")
