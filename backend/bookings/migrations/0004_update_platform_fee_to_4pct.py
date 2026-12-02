from decimal import Decimal

from django.db import migrations

PLATFORM_FEE_RATE = Decimal("0.04")
ELIGIBLE_ESCROW_STATUSES = {"UNPAID", "FAILED"}


def apply_new_fee_rate(apps, schema_editor):
    Booking = apps.get_model("bookings", "Booking")
    bookings = Booking.objects.filter(escrow_status__in=ELIGIBLE_ESCROW_STATUSES)

    for booking in bookings.iterator():
        subtotal = booking.subtotal_amount or Decimal("0.00")
        platform_fee = (subtotal * PLATFORM_FEE_RATE).quantize(Decimal("0.01"))
        total_amount = (subtotal + platform_fee).quantize(Decimal("0.01"))
        if booking.platform_fee == platform_fee and booking.total_amount == total_amount:
            continue
        booking.platform_fee = platform_fee
        booking.total_amount = total_amount
        booking.save(update_fields=["platform_fee", "total_amount", "updated_at"])


class Migration(migrations.Migration):

    dependencies = [
        ("bookings", "0003_booking_availability_slot"),
    ]

    operations = [
        migrations.RunPython(apply_new_fee_rate, migrations.RunPython.noop),
    ]
