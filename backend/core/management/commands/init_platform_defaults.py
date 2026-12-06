from django.core.management.base import BaseCommand

from learn.management.commands.seed_learn_demo import CATEGORIES as LEARN_CATEGORIES
from learn.models import LearningCategory
from requests_div.models import RequestCategory

REQUEST_CATEGORIES = [
    {"slug": "technology-development", "name_en": "Technology & Development", "name_ar": "التقنية والتطوير", "sort_order": 1},
    {"slug": "graphics-design", "name_en": "Graphics & Design", "name_ar": "التصميم والجرافيك", "sort_order": 2},
    {"slug": "writing-translation", "name_en": "Writing & Translation", "name_ar": "الكتابة والترجمة", "sort_order": 3},
    {"slug": "digital-marketing", "name_en": "Digital Marketing", "name_ar": "التسويق الرقمي", "sort_order": 4},
]


class Command(BaseCommand):
    help = "Idempotently initialize required Learn & Requests service categories without creating demo users or bookings."

    def handle(self, *args, **options):
        learn_count = 0
        for row in LEARN_CATEGORIES:
            LearningCategory.objects.update_or_create(
                slug=row["slug"],
                defaults={
                    "name_en": row["name_en"],
                    "name_ar": row["name_ar"],
                    "description_en": row["description_en"],
                    "description_ar": row["description_ar"],
                    "image_path": row["image_path"],
                    "sort_order": row["sort_order"],
                    "is_active": True,
                },
            )
            learn_count += 1

        req_count = 0
        for row in REQUEST_CATEGORIES:
            RequestCategory.objects.update_or_create(
                slug=row["slug"],
                defaults={
                    "name_en": row["name_en"],
                    "name_ar": row["name_ar"],
                    "sort_order": row["sort_order"],
                    "is_active": True,
                },
            )
            req_count += 1

        self.stdout.write(
            self.style.SUCCESS(f"Initialized {learn_count} Learn categories and {req_count} Request categories.")
        )
