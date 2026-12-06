from django.core.management.base import BaseCommand
from django.utils import timezone

from bookings.models import Booking, BookingUmrahBadalEvidence
from core.models import SecurityAuditEvent
from core.storage import delete_storage_file_safely
from disputes.models import Dispute


class Command(BaseCommand):
    help = (
        "Idempotently delete Umrah Badal proof video files from storage when the customer has "
        "explicitly confirmed download, the booking is COMPLETED, and no unresolved dispute exists."
    )

    def handle(self, *args, **options):
        open_dispute_booking_ids = set(
            Dispute.objects.filter(
                status__in=[Dispute.Status.OPEN, Dispute.Status.UNDER_REVIEW]
            ).values_list("booking_id", flat=True)
        )
        candidates = (
            BookingUmrahBadalEvidence.objects.select_related("booking")
            .filter(
                customer_download_confirmed=True,
                video_deleted_at__isnull=True,
                booking__status=Booking.Status.COMPLETED,
            )
            .exclude(booking_id__in=open_dispute_booking_ids)
        )

        now = timezone.now()
        purged = 0
        for item in candidates:
            delete_storage_file_safely(item.video_upload)
            item.video_upload = ""
            item.video_deleted_at = now
            item.save(update_fields=["video_upload", "video_deleted_at", "updated_at"])
            purged += 1

        if purged:
            SecurityAuditEvent.objects.create(
                actor=None,
                action="PROOF_VIDEOS_CLEANUP_BATCH",
                target_type="system",
                target_id="cleanup_confirmed_proof_videos",
                metadata={"purged_count": purged},
            )
        self.stdout.write(self.style.SUCCESS(f"Purged {purged} confirmed proof video object(s)."))
