from decimal import Decimal
from django.db import migrations, models


def mark_existing_bookings_as_legacy_v1(apps, schema_editor):
    Booking = apps.get_model("bookings", "Booking")
    Booking.objects.all().update(pricing_policy_version="v1_legacy_4pct_split")


class Migration(migrations.Migration):

    dependencies = [
        ("bookings", "0008_paymentwebhookevent_stripe_event_id"),
    ]

    operations = [
        migrations.AddField(
            model_name="booking",
            name="pricing_policy_version",
            field=models.CharField(default="v1_legacy_4pct_split", max_length=32),
        ),
        migrations.AddField(
            model_name="booking",
            name="processing_fee_amount",
            field=models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=10),
        ),
        migrations.RunPython(mark_existing_bookings_as_legacy_v1, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="booking",
            name="pricing_policy_version",
            field=models.CharField(default="v2_8pct_provider_deducted", max_length=32),
        ),
    ]
