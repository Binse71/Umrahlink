from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from core.models import Division, ProviderMembership
from learn.models import LearningCategory, LessonOffer, TeacherProfile, TeacherQualification

User = get_user_model()


class LinkLearnPublicAPITests(APITestCase):
    def setUp(self):
        self.cat_quran = LearningCategory.objects.create(
            slug="quran",
            name_en="Qur'an",
            name_ar="القرآن الكريم",
            description_en="Hifdh, Tajweed and recitation",
            description_ar="الحفظ والتجويد والتلاوة",
            image_path="/images/learn/cat-quran.jpg",
            sort_order=1,
        )
        self.cat_arabic = LearningCategory.objects.create(
            slug="arabic",
            name_en="Arabic",
            name_ar="اللغة العربية",
            description_en="Speaking, reading, writing and grammar",
            description_ar="المحادثة والقراءة والكتابة والنحو",
            image_path="/images/learn/cat-arabic.jpg",
            sort_order=2,
        )

        # Approved & discoverable teacher
        self.u_approved = User.objects.create_user(
            username="teach_ok",
            email="private-email@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.m_approved = ProviderMembership.objects.create(
            user=self.u_approved,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.t_approved = TeacherProfile.objects.create(
            membership=self.m_approved,
            display_name="Ustadh Ahmad",
            headline="Tajweed Specialist",
            bio="Experienced teacher.",
            teaching_approach="Step-by-step practice.",
            country="Egypt",
            spoken_languages=["Arabic", "English"],
            gender=TeacherProfile.Gender.MALE,
            years_experience=8,
            is_discoverable=True,
            rating_average=Decimal("4.90"),
            total_reviews=12,
        )
        self.t_approved.subjects.add(self.cat_quran)
        TeacherQualification.objects.create(
            teacher=self.t_approved,
            title="Public Ijazah Certificate",
            institution="Al-Azhar",
            year=2020,
            is_public_approved=True,
        )
        TeacherQualification.objects.create(
            teacher=self.t_approved,
            title="Private Unapproved Passport Note",
            institution="Internal",
            year=2021,
            is_public_approved=False,
        )
        LessonOffer.objects.create(
            teacher=self.t_approved,
            category=self.cat_quran,
            title="60-Min Tajweed",
            duration_minutes=60,
            price_usd=Decimal("25.00"),
            is_active=True,
        )

        # Pending teacher (must be excluded)
        self.u_pending = User.objects.create_user(
            username="teach_pending",
            email="pending@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.m_pending = ProviderMembership.objects.create(
            user=self.u_pending,
            division=Division.LEARN,
            status=ProviderMembership.Status.PENDING,
        )
        self.t_pending = TeacherProfile.objects.create(
            membership=self.m_pending,
            display_name="Pending Teacher",
            is_discoverable=True,
        )

        # Suspended teacher (must be excluded)
        self.u_suspended = User.objects.create_user(
            username="teach_susp",
            email="susp@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.m_suspended = ProviderMembership.objects.create(
            user=self.u_suspended,
            division=Division.LEARN,
            status=ProviderMembership.Status.SUSPENDED,
        )
        self.t_suspended = TeacherProfile.objects.create(
            membership=self.m_suspended,
            display_name="Suspended Teacher",
            is_discoverable=True,
        )

        # Approved UMRAH provider without LEARN membership (division isolation)
        self.u_umrah = User.objects.create_user(
            username="umrah_only",
            email="umrah@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.m_umrah = ProviderMembership.objects.create(
            user=self.u_umrah,
            division=Division.UMRAH,
            status=ProviderMembership.Status.APPROVED,
        )
        self.t_umrah = TeacherProfile.objects.create(
            membership=self.m_umrah,
            display_name="Umrah Only Provider",
            is_discoverable=True,
        )

    def test_categories_endpoint(self):
        resp = self.client.get("/api/v2/learn/categories/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 2)
        self.assertEqual(resp.data[0]["slug"], "quran")

    def test_visibility_exclusion_and_division_isolation(self):
        resp = self.client.get("/api/v2/learn/teachers/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn("results", resp.data)
        self.assertIn("count", resp.data)
        self.assertEqual(resp.data["count"], 1)
        names = [item["display_name"] for item in resp.data["results"]]
        self.assertEqual(names, ["Ustadh Ahmad"])

        # Direct retrieve of unapproved/suspended/umrah-only must 404
        for excluded_id in (self.t_pending.id, self.t_suspended.id, self.t_umrah.id, 999999):
            r = self.client.get(f"/api/v2/learn/teachers/{excluded_id}/")
            self.assertEqual(r.status_code, status.HTTP_404_NOT_FOUND)

    def test_public_serializer_privacy(self):
        resp = self.client.get(f"/api/v2/learn/teachers/{self.t_approved.id}/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        data = resp.data
        for private_key in ("email", "phone", "user", "membership", "verification_notes"):
            self.assertNotIn(private_key, data)
        qual_titles = [q["title"] for q in data["qualifications"]]
        self.assertEqual(qual_titles, ["Public Ijazah Certificate"])

    def test_category_and_search_filters(self):
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?category=quran").data["count"], 1)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?category=arabic").data["count"], 0)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?q=Ahmad").data["count"], 1)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?q=NonExistent").data["count"], 0)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?min_price=20&max_price=30").data["count"], 1)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?min_price=40").data["count"], 0)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?gender=MALE&country=Egypt&language=Arabic").data["count"], 1)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?gender=FEMALE").data["count"], 0)
        self.assertEqual(self.client.get("/api/v2/learn/teachers/?min_rating=4.5").data["count"], 1)

    def test_empty_marketplace_state(self):
        TeacherProfile.objects.update(is_discoverable=False)
        resp = self.client.get("/api/v2/learn/teachers/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data["count"], 0)
        self.assertEqual(resp.data["results"], [])

    def test_public_endpoints_are_strictly_read_only(self):
        # Server-side enforcement: teacher creation/registration and category writes are blocked
        self.client.force_authenticate(user=self.u_approved)
        self.assertEqual(
            self.client.post("/api/v2/learn/teachers/", {"display_name": "Bypass"}, format="json").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.post("/api/v2/learn/categories/", {"slug": "hack"}, format="json").status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )


class Phase52TeacherInfrastructureTests(APITestCase):
    def setUp(self):
        self.cat_quran = LearningCategory.objects.create(
            slug="quran",
            name_en="Qur'an",
            name_ar="القرآن الكريم",
            description_en="Hifdh, Tajweed and recitation",
            description_ar="الحفظ والتجويد والتلاوة",
            sort_order=1,
        )
        self.cat_kids = LearningCategory.objects.create(
            slug="kids-learning",
            name_en="Kids Learning",
            name_ar="تعلّم الأطفال",
            description_en="Age-appropriate personalised education",
            description_ar="تعليم مخصص للأطفال",
            sort_order=5,
        )
        self.staff = User.objects.create_user(
            username="learn_staff",
            email="learn-staff@example.com",
            password="Password123!",
            role=User.Role.ADMIN,
            is_staff=True,
        )

    def test_complete_new_teacher_onboarding_to_public_discovery(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from core.models import UserTwoFactorConfig
        from core.totp import compute_totp, generate_totp_secret

        # 1. Path A registration
        reg = self.client.post(
            "/api/v2/learn/apply/register/",
            {
                "email": "newteacher52@example.com",
                "password": "StrongPassword123!",
                "legal_name": "Bilal Al-Qari",
                "display_name": "Ustadh Bilal",
                "country": "Egypt",
                "timezone": "Africa/Cairo",
            },
            format="json",
        )
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED, reg.data)
        token = reg.data["token"]
        teacher_id = reg.data["onboarding"]["id"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token}")

        # 2. Save Steps 2 & 3 (teaching profile + qualification)
        patch_resp = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {
                "headline": "Tajweed & Hifdh Teacher",
                "bio": "10 years teaching Qur'an recitation.",
                "teaching_approach": "Structured weekly revision.",
                "spoken_languages": ["Arabic", "English"],
                "specialisations": ["Tajweed", "Hifdh"],
                "intended_age_groups": ["ADULTS"],
                "years_experience": 10,
                "subject_slugs": ["quran"],
            },
            format="json",
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)

        # Cannot publish profile before approval
        pub_early = self.client.patch(
            "/api/v2/learn/teacher/onboarding/",
            {"is_discoverable": True},
            format="json",
        )
        self.assertEqual(pub_early.status_code, status.HTTP_403_FORBIDDEN)

        # Upload verification document
        pdf = SimpleUploadedFile("ijazah.pdf", b"%PDF-1.4\n%ok\n%%EOF", content_type="application/pdf")
        doc_resp = self.client.post(
            "/api/v2/documents/",
            {"file": pdf, "division": Division.LEARN, "category": "VERIFICATION"},
            format="multipart",
        )
        self.assertEqual(doc_resp.status_code, status.HTTP_201_CREATED)
        doc_id = doc_resp.data["id"]

        qual_resp = self.client.post(
            "/api/v2/learn/teacher/qualifications/",
            {
                "title": "Ijazah in Hafs",
                "institution": "Al-Azhar",
                "year": 2018,
                "supporting_document": doc_id,
            },
            format="json",
        )
        self.assertEqual(qual_resp.status_code, status.HTTP_201_CREATED)
        self.assertFalse(qual_resp.data["is_public_approved"])
        qual_id = qual_resp.data["id"]

        # 3. Submit blocked before 2FA enabled
        sub_no_2fa = self.client.post(
            "/api/v2/learn/teacher/onboarding/submit/",
            {"accept_terms": True},
            format="json",
        )
        self.assertEqual(sub_no_2fa.status_code, status.HTTP_400_BAD_REQUEST)

        # Enable 2FA via API
        setup = self.client.post("/api/v2/auth/2fa/setup/", {}, format="json")
        code = compute_totp(setup.data["secret"])
        self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")

        # Submit succeeds now
        sub_ok = self.client.post(
            "/api/v2/learn/teacher/onboarding/submit/",
            {"accept_terms": True},
            format="json",
        )
        self.assertEqual(sub_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_ok.data["application_status"], "SUBMITTED")
        self.assertTrue(sub_ok.data["application_reference"].startswith("LRN-"))

        # Unapproved teacher cannot create lesson offers
        offer_early = self.client.post(
            "/api/v2/learn/teacher/offers/",
            {"category_slug": "quran", "title": "Tajweed", "duration_minutes": 60, "price_usd": "25.00"},
            format="json",
        )
        self.assertEqual(offer_early.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Staff WITHOUT 2FA blocked from approving
        self.client.credentials()
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(
            self.client.post(f"/api/v2/learn/staff/applications/{teacher_id}/approve/", {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Staff enables 2FA and approves
        UserTwoFactorConfig.objects.create(
            user=self.staff, secret_key=generate_totp_secret(), is_enabled=True, is_mandatory=True
        )
        approve = self.client.post(
            f"/api/v2/learn/staff/applications/{teacher_id}/approve/",
            {"review_notes": "Approved after document check", "approve_qualification_ids": [qual_id]},
            format="json",
        )
        self.assertEqual(approve.status_code, status.HTTP_200_OK)
        self.assertEqual(approve.data["application_status"], "APPROVED")

        # 5. Approved teacher creates lesson, trial, package, availability, and publishes profile
        self.client.force_authenticate(user=User.objects.get(email="newteacher52@example.com"))
        lesson = self.client.post(
            "/api/v2/learn/teacher/offers/",
            {"category_slug": "quran", "title": "60-Min Tajweed", "duration_minutes": 60, "price_usd": "30.00"},
            format="json",
        )
        self.assertEqual(lesson.status_code, status.HTTP_201_CREATED)

        # Misleading package price (> regular * count) rejected
        bad_pkg = self.client.post(
            "/api/v2/learn/teacher/offers/",
            {
                "category_slug": "quran",
                "title": "5-Lesson Package",
                "duration_minutes": 60,
                "price_usd": "200.00",
                "regular_unit_price_usd": "30.00",
                "package_lessons_count": 5,
                "package_expiry_days": 60,
            },
            format="json",
        )
        self.assertEqual(bad_pkg.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid package accepted
        good_pkg = self.client.post(
            "/api/v2/learn/teacher/offers/",
            {
                "category_slug": "quran",
                "title": "5-Lesson Package",
                "duration_minutes": 60,
                "price_usd": "135.00",
                "regular_unit_price_usd": "30.00",
                "package_lessons_count": 5,
                "package_expiry_days": 60,
            },
            format="json",
        )
        self.assertEqual(good_pkg.status_code, status.HTTP_201_CREATED)
        self.assertEqual(good_pkg.data["discount_percent"], 10)

        # Child-specific offering blocked when child_teaching_approved is False
        kids_offer = self.client.post(
            "/api/v2/learn/teacher/offers/",
            {
                "category_slug": "kids-learning",
                "title": "Kids Qur'an",
                "intended_age_group": "KIDS",
                "duration_minutes": 45,
                "price_usd": "20.00",
            },
            format="json",
        )
        self.assertEqual(kids_offer.status_code, status.HTTP_403_FORBIDDEN)

        # Availability rule + overlap check
        r1 = self.client.post(
            "/api/v2/learn/teacher/availability/rules/",
            {"day_of_week": 0, "start_time": "09:00:00", "end_time": "12:00:00"},
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        r_overlap = self.client.post(
            "/api/v2/learn/teacher/availability/rules/",
            {"day_of_week": 0, "start_time": "11:00:00", "end_time": "13:00:00"},
            format="json",
        )
        self.assertEqual(r_overlap.status_code, status.HTTP_400_BAD_REQUEST)

        # Publish profile
        pub = self.client.patch("/api/v2/learn/teacher/profile/", {"is_discoverable": True}, format="json")
        self.assertEqual(pub.status_code, status.HTTP_200_OK)

        # Public marketplace now shows Ustadh Bilal with public qualification & slots
        self.client.force_authenticate(user=None)
        pub_list = self.client.get("/api/v2/learn/teachers/")
        self.assertEqual(pub_list.data["count"], 1)
        self.assertEqual(pub_list.data["results"][0]["display_name"], "Ustadh Bilal")
        avail = self.client.get(f"/api/v2/learn/teachers/{teacher_id}/availability/?viewer_tz=Europe/London")
        self.assertEqual(avail.status_code, status.HTTP_200_OK)
        self.assertGreater(len(avail.data["slots"]), 0)

    def test_existing_umrah_provider_applies_without_duplicate_account(self):
        umrah_user = User.objects.create_user(
            username="umrah_prov_52",
            email="umrah52@example.com",
            password="Password123!",
            first_name="Omar",
            last_name="Hassan",
            role=User.Role.PROVIDER,
        )
        ProviderMembership.objects.create(
            user=umrah_user, division=Division.UMRAH, status=ProviderMembership.Status.APPROVED
        )

        self.client.force_authenticate(user=umrah_user)
        onb = self.client.get("/api/v2/learn/teacher/onboarding/")
        self.assertEqual(onb.status_code, status.HTTP_200_OK)
        self.assertEqual(onb.data["membership_status"], ProviderMembership.Status.PENDING)

        # Still cannot create offerings until LEARN is approved
        self.assertEqual(
            self.client.post(
                "/api/v2/learn/teacher/offers/",
                {"category_slug": "quran", "title": "Lesson", "duration_minutes": 60, "price_usd": "20.00"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
