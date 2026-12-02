from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from core.models import Division, ProviderMembership
from learn.models import LearningCategory, LessonOffer, TeacherProfile, TeacherQualification

User = get_user_model()

CATEGORIES = [
    {
        "slug": "quran",
        "name_en": "Qur'an",
        "name_ar": "القرآن الكريم",
        "description_en": "Hifdh, Tajweed and recitation",
        "description_ar": "الحفظ والتجويد والتلاوة",
        "image_path": "/images/learn/cat-quran.jpg",
        "sort_order": 1,
    },
    {
        "slug": "arabic",
        "name_en": "Arabic",
        "name_ar": "اللغة العربية",
        "description_en": "Speaking, reading, writing and grammar",
        "description_ar": "المحادثة والقراءة والكتابة والنحو",
        "image_path": "/images/learn/cat-arabic.jpg",
        "sort_order": 2,
    },
    {
        "slug": "english",
        "name_en": "English",
        "name_ar": "اللغة الإنجليزية",
        "description_en": "Conversation, grammar and fluency",
        "description_ar": "المحادثة والقواعد والطلاقة",
        "image_path": "/images/learn/cat-english.jpg",
        "sort_order": 3,
    },
    {
        "slug": "islamic-studies",
        "name_en": "Islamic Studies",
        "name_ar": "الدراسات الإسلامية",
        "description_en": "Fiqh, Hadith, Aqeedah and Tafsir",
        "description_ar": "الفقه والحديث والعقيدة والتفسير",
        "image_path": "/images/learn/cat-islamic-studies.jpg",
        "sort_order": 4,
    },
    {
        "slug": "kids-learning",
        "name_en": "Kids Learning",
        "name_ar": "تعلّم الأطفال",
        "description_en": "Age-appropriate personalised education",
        "description_ar": "تعليم مخصص ومناسب لأعمار الأطفال",
        "image_path": "/images/division-learn.jpg",
        "sort_order": 5,
    },
    {
        "slug": "other-languages",
        "name_en": "Other Languages",
        "name_ar": "لغات أخرى",
        "description_en": "International language learning",
        "description_ar": "تعلّم لغات عالمية متعددة",
        "image_path": "/images/learn/cat-languages.jpg",
        "sort_order": 6,
    },
]

DEMO_TEACHERS = [
    {
        "username": "demo_learn_ustadh_tariq",
        "email": "demo-tariq@umrahlink.local",
        "display_name": "Ustadh Tariq Al-Mansoor (Demo)",
        "headline": "Tajweed & Classical Arabic Instructor",
        "bio": "Structured 1-on-1 recitation, Makharij practice, and foundational Arabic grammar for adults and teens.",
        "teaching_approach": "Patient step-by-step correction with clear weekly recitation goals and revision notes.",
        "country": "Egypt",
        "spoken_languages": ["Arabic", "English"],
        "gender": TeacherProfile.Gender.MALE,
        "years_experience": 9,
        "photo_url": "/images/learn/cat-arabic.jpg",
        "categories": ["quran", "arabic"],
        "qualifications": [
            {"title": "Sample Demonstration Profile — Local Dev Only", "institution": "Local Test Seed", "year": 2024},
        ],
        "offers": [
            {"category": "quran", "title": "60-Minute Tajweed & Recitation", "duration": 60, "price": "24.00", "is_trial": False},
            {"category": "quran", "title": "30-Minute Introductory Assessment", "duration": 30, "price": "10.00", "is_trial": True},
            {"category": "arabic", "title": "5-Lesson Arabic Foundation Package", "duration": 60, "price": "110.00", "pkg_count": 5, "pkg_days": 60},
        ],
    },
    {
        "username": "demo_learn_ustadha_amina",
        "email": "demo-amina@umrahlink.local",
        "display_name": "Ustadha Amina Rahman (Demo)",
        "headline": "English Fluency & Kids Learning Specialist",
        "bio": "Supportive online instruction in English fluency and age-appropriate foundational learning for families.",
        "teaching_approach": "Interactive, confidence-building sessions tailored to each student's pace.",
        "country": "United Kingdom",
        "spoken_languages": ["English", "Arabic"],
        "gender": TeacherProfile.Gender.FEMALE,
        "years_experience": 7,
        "photo_url": "/images/learn/cat-english.jpg",
        "categories": ["english", "kids-learning"],
        "qualifications": [
            {"title": "Sample Demonstration Profile — Local Dev Only", "institution": "Local Test Seed", "year": 2024},
        ],
        "offers": [
            {"category": "english", "title": "60-Minute English Conversation & Grammar", "duration": 60, "price": "28.00", "is_trial": False},
            {"category": "kids-learning", "title": "45-Minute Kids Guided Session", "duration": 45, "price": "22.00", "is_trial": False},
        ],
    },
    {
        "username": "demo_learn_ustadh_ibrahim",
        "email": "demo-ibrahim@umrahlink.local",
        "display_name": "Ustadh Ibrahim Haddad (Demo)",
        "headline": "Islamic Studies & Multilingual Tutor",
        "bio": "Structured lessons in foundational Fiqh, Seerah, and conversational Arabic and Turkish.",
        "teaching_approach": "Clear topic outlines with practical comprehension checks after every session.",
        "country": "Turkey",
        "spoken_languages": ["Arabic", "English", "Turkish"],
        "gender": TeacherProfile.Gender.MALE,
        "years_experience": 6,
        "photo_url": "/images/learn/learn-recruit.jpg",
        "categories": ["islamic-studies", "other-languages"],
        "qualifications": [
            {"title": "Sample Demonstration Profile — Local Dev Only", "institution": "Local Test Seed", "year": 2024},
        ],
        "offers": [
            {"category": "islamic-studies", "title": "60-Minute Islamic Studies Session", "duration": 60, "price": "26.00", "is_trial": False},
            {"category": "other-languages", "title": "60-Minute Turkish Conversation", "duration": 60, "price": "22.00", "is_trial": False},
        ],
    },
]


class Command(BaseCommand):
    help = "Seed or clear local development Link Learn categories and clearly marked demo teachers."

    def add_arguments(self, parser):
        parser.add_argument("--clear", action="store_true", help="Remove seeded demo teachers (keeps categories).")
        parser.add_argument("--categories-only", action="store_true", help="Seed only the 6 Link Learn categories.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_learn_demo can only run when DEBUG=True.")

        if options["clear"]:
            usernames = [t["username"] for t in DEMO_TEACHERS]
            deleted, _ = User.objects.filter(username__in=usernames).delete()
            self.stdout.write(self.style.SUCCESS(f"Cleared demo Link Learn users/profiles ({deleted} objects removed)."))
            return

        cat_map = {}
        for item in CATEGORIES:
            cat, _ = LearningCategory.objects.update_or_create(
                slug=item["slug"],
                defaults={k: v for k, v in item.items() if k != "slug"},
            )
            cat_map[cat.slug] = cat

        self.stdout.write(self.style.SUCCESS(f"Ensured {len(cat_map)} Link Learn categories."))

        if options["categories_only"]:
            return

        for spec in DEMO_TEACHERS:
            user, created = User.objects.get_or_create(
                username=spec["username"],
                defaults={
                    "email": spec["email"],
                    "role": User.Role.PROVIDER,
                    "is_active": True,
                },
            )
            if created:
                user.set_unusable_password()
                user.save(update_fields=["password"])

            membership, _ = ProviderMembership.objects.update_or_create(
                user=user,
                division=Division.LEARN,
                defaults={
                    "status": ProviderMembership.Status.APPROVED,
                    "verified_at": timezone.now(),
                },
            )

            profile, _ = TeacherProfile.objects.update_or_create(
                membership=membership,
                defaults={
                    "display_name": spec["display_name"],
                    "headline": spec["headline"],
                    "bio": spec["bio"],
                    "teaching_approach": spec["teaching_approach"],
                    "country": spec["country"],
                    "spoken_languages": spec["spoken_languages"],
                    "gender": spec["gender"],
                    "years_experience": spec["years_experience"],
                    "photo_url": spec["photo_url"],
                    "is_discoverable": True,
                    "rating_average": None,
                    "total_reviews": 0,
                },
            )
            profile.subjects.set([cat_map[s] for s in spec["categories"]])

            profile.qualifications.all().delete()
            for q in spec["qualifications"]:
                TeacherQualification.objects.create(
                    teacher=profile,
                    title=q["title"],
                    institution=q["institution"],
                    year=q["year"],
                    is_public_approved=True,
                )

            profile.offers.all().delete()
            for o in spec["offers"]:
                LessonOffer.objects.create(
                    teacher=profile,
                    category=cat_map[o["category"]],
                    title=o["title"],
                    duration_minutes=o["duration"],
                    price_usd=Decimal(o["price"]),
                    is_trial=o.get("is_trial", False),
                    package_lessons_count=o.get("pkg_count"),
                    package_expiry_days=o.get("pkg_days"),
                    is_active=True,
                )

        self.stdout.write(self.style.SUCCESS(f"Seeded {len(DEMO_TEACHERS)} local dev demo teachers."))
