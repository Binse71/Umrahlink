from django.db import migrations


def backfill_umrah_memberships(apps, schema_editor):
    ProviderProfile = apps.get_model("accounts", "ProviderProfile")
    ProviderMembership = apps.get_model("core", "ProviderMembership")

    for profile in ProviderProfile.objects.select_related("user", "approved_by").all():
        ProviderMembership.objects.get_or_create(
            user_id=profile.user_id,
            division="UMRAH",
            defaults={
                "status": profile.verification_status,
                "verified_at": profile.approved_at,
                "verified_by_id": profile.approved_by_id,
                "rejection_reason": profile.rejected_reason or "",
            },
        )


def reverse_backfill(apps, schema_editor):
    ProviderMembership = apps.get_model("core", "ProviderMembership")
    ProviderMembership.objects.filter(division="UMRAH").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0001_initial"),
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(backfill_umrah_memberships, reverse_backfill),
    ]
