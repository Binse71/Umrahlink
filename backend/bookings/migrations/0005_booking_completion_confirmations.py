from datetime import timedelta

from django.db import migrations, models
from django.utils import timezone


def seed_acceptance_deadlines(apps, schema_editor):
    Booking = apps.get_model("bookings", "Booking")
    now = timezone.now()
    queryset = Booking.objects.filter(status="REQUESTED", acceptance_deadline_at__isnull=True)
    for booking in queryset.iterator():
        base_time = booking.created_at or now
        booking.acceptance_deadline_at = base_time + timedelta(hours=24)
        booking.save(update_fields=["acceptance_deadline_at", "updated_at"])


class Migration(migrations.Migration):

    dependencies = [
        ("bookings", "0004_update_platform_fee_to_4pct"),
    ]

    operations = [
        migrations.AddField(
            model_name="booking",
            name="acceptance_deadline_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="booking",
            name="provider_completed_confirmed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="booking",
            name="customer_completed_confirmed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(seed_acceptance_deadlines, migrations.RunPython.noop),
    ]
