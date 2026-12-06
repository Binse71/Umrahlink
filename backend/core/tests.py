from decimal import Decimal
import shutil
import tempfile

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from accounts.models import ProviderProfile
from core.finance import (
    calculate_commission_split,
    freeze_provider_balance,
    get_provider_balances,
    record_payment_receipt_and_earning,
    record_refund_ledger,
    release_pending_to_available,
    request_withdrawal,
)
from core.models import (
    Division,
    DocumentAccessLog,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    SecurityAuditEvent,
    VerificationAuditEvent,
    WithdrawalRequest,
)
from core.totp import compute_totp, generate_totp_secret, verify_totp

User = get_user_model()


def make_test_jpeg_bytes() -> bytes:
    # Minimal valid JPEG bytes with JFIF header and EOI
    return (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
        b"\xff\xdb\x00C\x00" + (b"\x08" * 64) + b"\xff\xc0\x00\x0b\x08\x00\x01\x00\x01\x01\x01\x11\x00"
        b"\xff\xd9"
    )


class Phase4CoreInfrastructureTests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp(prefix="umrah_core_test_")
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media)
        self.media_override.enable()

        self.customer = User.objects.create_user(
            username="cust1",
            email="cust1@example.com",
            password="Password123!",
            role=User.Role.CUSTOMER,
        )
        self.provider = User.objects.create_user(
            username="prov1",
            email="prov1@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.other_provider = User.objects.create_user(
            username="prov2",
            email="prov2@example.com",
            password="Password123!",
            role=User.Role.PROVIDER,
        )
        self.staff = User.objects.create_user(
            username="staff1",
            email="staff1@example.com",
            password="Password123!",
            role=User.Role.ADMIN,
            is_staff=True,
        )
        ProviderProfile.objects.create(
            user=self.provider,
            professional_name="Prov One",
            verification_status=ProviderProfile.VerificationStatus.APPROVED,
        )

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def test_division_membership_isolation_and_unified_application(self):
        # Standard account can apply for division membership independently (Phase 10.2A)
        self.client.force_authenticate(user=self.customer)
        resp = self.client.post("/api/v2/memberships/", {"division": Division.LEARN}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["status"], ProviderMembership.Status.PENDING)

        # Staff account cannot hold public division memberships
        self.client.force_authenticate(user=self.staff)
        staff_resp = self.client.post("/api/v2/memberships/", {"division": Division.LEARN}, format="json")
        self.assertEqual(staff_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Provider with UMRAH approved does NOT get LEARN or REQUESTS
        ProviderMembership.objects.create(
            user=self.provider,
            division=Division.UMRAH,
            status=ProviderMembership.Status.APPROVED,
        )
        self.assertFalse(
            ProviderMembership.objects.filter(
                user=self.provider,
                division__in=[Division.LEARN, Division.REQUESTS],
                status=ProviderMembership.Status.APPROVED,
            ).exists()
        )

        # Provider can apply for LEARN independently (starts PENDING)
        self.client.force_authenticate(user=self.provider)
        resp = self.client.post("/api/v2/memberships/", {"division": Division.LEARN}, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["status"], ProviderMembership.Status.PENDING)
        self.assertEqual(resp.data["division"], Division.LEARN)

    def test_verification_permissions_and_staff_workflow(self):
        self.client.force_authenticate(user=self.provider)
        mem_resp = self.client.post("/api/v2/memberships/", {"division": Division.LEARN}, format="json")
        self.assertEqual(mem_resp.status_code, status.HTTP_201_CREATED)
        membership_id = mem_resp.data["id"]

        sub_resp = self.client.post(
            "/api/v2/verifications/",
            {
                "membership": membership_id,
                "notes": "10 years Tajweed & Arabic teaching experience.",
            },
            format="json",
        )
        self.assertEqual(sub_resp.status_code, status.HTTP_201_CREATED)
        sub_id = sub_resp.data["id"]

        # Provider cannot approve own submission
        approve_self = self.client.post(f"/api/v2/verifications/{sub_id}/approve/", {}, format="json")
        self.assertEqual(approve_self.status_code, status.HTTP_403_FORBIDDEN)

        # Staff without 2FA cannot approve submission
        self.client.force_authenticate(user=self.staff)
        no_2fa = self.client.post(f"/api/v2/verifications/{sub_id}/approve/", {}, format="json")
        self.assertEqual(no_2fa.status_code, status.HTTP_403_FORBIDDEN)

        # Staff enables 2FA, then can approve submission
        from core.models import UserTwoFactorConfig

        UserTwoFactorConfig.objects.create(
            user=self.staff,
            secret_key=generate_totp_secret(),
            is_enabled=True,
            is_mandatory=True,
        )
        approve_staff = self.client.post(
            f"/api/v2/verifications/{sub_id}/approve/",
            {"review_notes": "Credentials verified"},
            format="json",
        )
        self.assertEqual(approve_staff.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_staff.data["status"], ProviderMembership.Status.APPROVED)

        membership = ProviderMembership.objects.get(user=self.provider, division=Division.LEARN)
        self.assertEqual(membership.status, ProviderMembership.Status.APPROVED)
        self.assertIsNotNone(membership.verified_at)
        self.assertTrue(
            VerificationAuditEvent.objects.filter(
                submission_id=sub_id,
                to_status=ProviderMembership.Status.APPROVED,
                actor=self.staff,
            ).exists()
        )

        # Staff can suspend
        suspend_resp = self.client.post(
            f"/api/v2/verifications/{sub_id}/suspend/",
            {"review_notes": "Temporary review"},
            format="json",
        )
        self.assertEqual(suspend_resp.status_code, status.HTTP_200_OK)
        membership.refresh_from_db()
        self.assertEqual(membership.status, ProviderMembership.Status.SUSPENDED)

    def test_private_document_upload_validation_and_signed_download(self):
        self.client.force_authenticate(user=self.provider)

        # Reject invalid extension (.exe)
        bad_file = SimpleUploadedFile("malware.exe", b"MZ\x90\x00", content_type="application/octet-stream")
        bad_resp = self.client.post(
            "/api/v2/documents/",
            {"file": bad_file, "division": Division.LEARN, "category": PrivateDocument.Category.VERIFICATION},
            format="multipart",
        )
        self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Accept valid PDF
        pdf_file = SimpleUploadedFile("ijazah.pdf", b"%PDF-1.4\n%test\n%%EOF", content_type="application/pdf")
        good_resp = self.client.post(
            "/api/v2/documents/",
            {"file": pdf_file, "division": Division.LEARN, "category": PrivateDocument.Category.VERIFICATION},
            format="multipart",
        )
        self.assertEqual(good_resp.status_code, status.HTTP_201_CREATED)
        doc_id = good_resp.data["id"]

        # Filename should be UUID-randomized, not original 'ijazah.pdf'
        doc = PrivateDocument.objects.get(id=doc_id)
        self.assertNotIn("ijazah", doc.file.name)
        self.assertEqual(len(doc.sha256_checksum), 64)

        # Other provider cannot get download URL or download
        self.client.force_authenticate(user=self.other_provider)
        self.assertEqual(
            self.client.get(f"/api/v2/documents/{doc_id}/download-url/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Owner can get signed download URL and download
        self.client.force_authenticate(user=self.provider)
        url_resp = self.client.get(f"/api/v2/documents/{doc_id}/download-url/")
        self.assertEqual(url_resp.status_code, status.HTTP_200_OK)
        download_url = url_resp.data["download_url"]
        dl_resp = self.client.get(download_url)
        self.assertEqual(dl_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(DocumentAccessLog.objects.filter(document=doc, actor=self.provider).exists())

        # Staff can also download
        self.client.force_authenticate(user=self.staff)
        staff_url = self.client.get(f"/api/v2/documents/{doc_id}/download-url/").data["download_url"]
        staff_dl = self.client.get(staff_url)
        self.assertEqual(staff_dl.status_code, status.HTTP_200_OK)
        self.assertTrue(DocumentAccessLog.objects.filter(document=doc, actor=self.staff).exists())

    def test_ledger_immutability_commission_split_and_lifecycle(self):
        # 8% provider-deducted commission, 92% net
        gross, fee, net = calculate_commission_split(Decimal("100.00"))
        self.assertEqual(gross, Decimal("100.00"))
        self.assertEqual(fee, Decimal("8.00"))
        self.assertEqual(net, Decimal("92.00"))

        # Record payment receipt & earning (idempotent)
        record_payment_receipt_and_earning(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="booking:bk-1",
            service_price=Decimal("100.00"),
            idempotency_prefix="pay-bk-1",
        )
        # Duplicate call must not double credit
        record_payment_receipt_and_earning(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="booking:bk-1",
            service_price=Decimal("100.00"),
            idempotency_prefix="pay-bk-1",
        )
        bal = get_provider_balances(self.provider, Division.LEARN)
        self.assertEqual(bal["pending"], "92.00")
        self.assertEqual(bal["available"], "0.00")

        # LedgerEntry is append-only (update and delete forbidden)
        entry = LedgerEntry.objects.filter(provider=self.provider).first()
        entry.amount = Decimal("999.00")
        with self.assertRaises(ValidationError):
            entry.save()
        with self.assertRaises(ValidationError):
            entry.delete()

        # Settlement release PENDING -> AVAILABLE
        release_pending_to_available(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="booking:bk-1",
            amount=Decimal("92.00"),
            idempotency_prefix="rel-bk-1",
        )
        bal = get_provider_balances(self.provider, Division.LEARN)
        self.assertEqual(bal["pending"], "0.00")
        self.assertEqual(bal["available"], "92.00")

        # Dispute freeze AVAILABLE -> FROZEN
        freeze_provider_balance(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="dispute:dsp-1",
            amount=Decimal("30.00"),
            idempotency_prefix="frz-dsp-1",
        )
        bal = get_provider_balances(self.provider, Division.LEARN)
        self.assertEqual(bal["available"], "62.00")
        self.assertEqual(bal["frozen"], "30.00")

        # Refund ledger reduces frozen/available and records REFUNDED
        record_refund_ledger(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="dispute:dsp-1",
            provider_amount=Decimal("30.00"),
            commission_amount=Decimal("2.61"),
            idempotency_prefix="ref-dsp-1",
        )
        bal = get_provider_balances(self.provider, Division.LEARN)
        self.assertEqual(bal["frozen"], "0.00")
        self.assertEqual(bal["available"], "62.00")
        self.assertEqual(bal["refunded"], "30.00")

    def test_withdrawal_minimum_idempotency_and_2fa_required_for_staff(self):
        record_payment_receipt_and_earning(
            provider=self.provider,
            division=Division.REQUESTS,
            order_reference="project:prj-1",
            service_price=Decimal("100.00"),
            idempotency_prefix="pay-prj-1",
        )
        release_pending_to_available(
            provider=self.provider,
            division=Division.REQUESTS,
            order_reference="project:prj-1",
            amount=Decimal("92.00"),
            idempotency_prefix="rel-prj-1",
        )

        # Below $25 minimum rejected for REQUESTS
        with self.assertRaises(ValidationError):
            request_withdrawal(
                provider=self.provider,
                division=Division.REQUESTS,
                amount=Decimal("20.00"),
                idempotency_key="wd-too-small",
            )

        # Valid $50 withdrawal reserves funds
        wd1 = request_withdrawal(
            provider=self.provider,
            division=Division.REQUESTS,
            amount=Decimal("50.00"),
            idempotency_key="wd-1",
        )
        # Idempotent replay returns same withdrawal without double reserving
        wd2 = request_withdrawal(
            provider=self.provider,
            division=Division.REQUESTS,
            amount=Decimal("50.00"),
            idempotency_key="wd-1",
        )
        self.assertEqual(wd1.id, wd2.id)
        bal = get_provider_balances(self.provider, Division.REQUESTS)
        self.assertEqual(bal["available"], "42.00")
        self.assertEqual(bal["reserved"], "50.00")

        # Staff WITHOUT verified 2FA cannot approve withdrawal
        self.client.force_authenticate(user=self.staff)
        no_2fa_resp = self.client.post(f"/api/v2/withdrawals/{wd1.id}/approve/", {}, format="json")
        self.assertEqual(no_2fa_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Staff enables and verifies TOTP 2FA via API
        setup_resp = self.client.post("/api/v2/auth/2fa/setup/", {}, format="json")
        self.assertEqual(setup_resp.status_code, status.HTTP_200_OK)
        secret = setup_resp.data["secret"]
        code = compute_totp(secret)
        verify_resp = self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")
        self.assertEqual(verify_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_resp.data["is_enabled"])

        # Now staff WITH verified 2FA can approve withdrawal
        ok_resp = self.client.post(
            f"/api/v2/withdrawals/{wd1.id}/approve/",
            {"admin_note": "Manual payout verified"},
            format="json",
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_resp.data["status"], WithdrawalRequest.Status.APPROVED)
        bal = get_provider_balances(self.provider, Division.REQUESTS)
        self.assertEqual(bal["reserved"], "50.00")
        self.assertEqual(bal["available"], "42.00")

    def test_totp_and_session_revocation(self):
        secret = generate_totp_secret()
        code = compute_totp(secret)
        self.assertTrue(verify_totp(secret, code))
        self.assertFalse(verify_totp(secret, "000000"))

        token = Token.objects.create(user=self.customer)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        revoke_resp = self.client.post("/api/v2/auth/sessions/revoke/", {}, format="json")
        self.assertEqual(revoke_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(Token.objects.filter(user=self.customer).exists())
        self.assertTrue(
            SecurityAuditEvent.objects.filter(
                actor=self.customer,
                action="SESSION_REVOKED",
            ).exists()
        )

    def test_phase32_provider_onboarding_photo_upload_and_password_recovery(self):
        # Test Phase 3.2 provider registration with multipart JPEG upload
        photo = SimpleUploadedFile("avatar.jpg", make_test_jpeg_bytes(), content_type="image/jpeg")
        reg_resp = self.client.post(
            "/api/auth/register/provider/",
            {
                "username": "newprov_p4",
                "email": "newprov_p4@example.com",
                "password": "StrongPassword123!",
                "first_name": "Ahmad",
                "last_name": "Saleh",
                "phone": "+966501234567",
                "preferred_language": "en",
                "professional_name": "Ahmad Saleh Guide",
                "city": "Makkah",
                "bio": "Guided step-by-step Umrah support.",
                "years_experience": "6",
                "base_locations": "Makkah",
                "supported_languages": ["en", "ar"],
                "credentials_summary": "UMRAH_BADAL_SUPPORT,ZIYARAH_GUIDE_SUPPORT",
                "profile_photo": photo,
            },
            format="multipart",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED, reg_resp.data)
        self.assertIn("token", reg_resp.data)
        self.assertEqual(reg_resp.data["user"]["role"], User.Role.PROVIDER)
        profile = ProviderProfile.objects.get(user__username="newprov_p4")
        self.assertEqual(profile.verification_status, ProviderProfile.VerificationStatus.PENDING)
        self.assertTrue(bool(profile.profile_photo.name))

        # Password recovery request returns 200 without leaking account existence
        reset_req = self.client.post(
            "/api/auth/password/reset/request/",
            {"email": "newprov_p4@example.com"},
            format="json",
        )
        self.assertEqual(reset_req.status_code, status.HTTP_200_OK)

    def test_phase50_bulk_ledger_immutability_refund_cap_and_3day_settlement(self):
        from datetime import timedelta
        from django.utils import timezone
        from core.finance import release_eligible_learn_settlement

        record_payment_receipt_and_earning(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="learn:lesson-1",
            service_price=Decimal("100.00"),
            idempotency_prefix="p50-pay-1",
        )

        # Bulk ORM update/delete must be blocked
        with self.assertRaises(ValidationError):
            LedgerEntry.objects.filter(provider=self.provider).update(amount=Decimal("500.00"))
        with self.assertRaises(ValidationError):
            LedgerEntry.objects.filter(provider=self.provider).delete()

        # 3-day settlement delay enforced for Link Learn
        completed_at = timezone.now()
        with self.assertRaises(ValidationError):
            release_eligible_learn_settlement(
                provider=self.provider,
                order_reference="learn:lesson-1",
                amount=Decimal("92.00"),
                completed_at=completed_at,
                now=completed_at + timedelta(days=2, hours=23),
                idempotency_prefix="p50-rel-early",
            )
        release_eligible_learn_settlement(
            provider=self.provider,
            order_reference="learn:lesson-1",
            amount=Decimal("92.00"),
            completed_at=completed_at,
            now=completed_at + timedelta(days=3),
            idempotency_prefix="p50-rel-ok",
        )

        # Refund cannot exceed original eligible provider payment ($92.00)
        freeze_provider_balance(
            provider=self.provider,
            division=Division.LEARN,
            order_reference="learn:lesson-1",
            amount=Decimal("92.00"),
            idempotency_prefix="p50-frz-1",
        )
        with self.assertRaises(ValidationError):
            record_refund_ledger(
                provider=self.provider,
                division=Division.LEARN,
                order_reference="learn:lesson-1",
                provider_amount=Decimal("93.00"),
                commission_amount=Decimal("8.00"),
                idempotency_prefix="p50-ref-excess",
            )

    def test_phase50_private_document_magic_bytes_path_traversal_and_headers(self):
        self.client.force_authenticate(user=self.provider)

        # Spoofed .pdf containing MZ executable header must be rejected
        spoofed_pdf = SimpleUploadedFile("fake.pdf", b"MZ\x90\x00\x03\x00\x00\x00", content_type="application/pdf")
        resp1 = self.client.post(
            "/api/v2/documents/",
            {"file": spoofed_pdf, "division": Division.LEARN, "category": PrivateDocument.Category.VERIFICATION},
            format="multipart",
        )
        self.assertEqual(resp1.status_code, status.HTTP_400_BAD_REQUEST)

        # Path traversal filename must be rejected by validate_private_upload
        from django.core.exceptions import ValidationError as DjangoValidationError
        from core.storage import validate_private_upload

        class UnsafeNamedFile:
            name = "../../secret.pdf"
            size = 20
            def read(self, n=-1): return b"%PDF-1.4\n%ok\n%%EOF"
            def seek(self, pos): pass
            def chunks(self): yield b"%PDF-1.4\n%ok\n%%EOF"

        with self.assertRaises(DjangoValidationError):
            validate_private_upload(UnsafeNamedFile())

        # Valid PDF download includes nosniff + attachment Content-Disposition
        valid_pdf = SimpleUploadedFile("cert.pdf", b"%PDF-1.4\n%ok\n%%EOF", content_type="application/pdf")
        ok_resp = self.client.post(
            "/api/v2/documents/",
            {"file": valid_pdf, "division": Division.LEARN, "category": PrivateDocument.Category.VERIFICATION},
            format="multipart",
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        doc_id = ok_resp.data["id"]
        dl_url = self.client.get(f"/api/v2/documents/{doc_id}/download-url/").data["download_url"]
        dl_resp = self.client.get(dl_url)
        self.assertEqual(dl_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(dl_resp["X-Content-Type-Options"], "nosniff")
        self.assertIn("attachment;", dl_resp["Content-Disposition"])

    def test_phase50_totp_replay_protection_teacher_2fa_and_division_notification(self):
        from types import SimpleNamespace
        from core.notifications import notify_division_event
        from core.permissions import IsApprovedTeacherWith2FA

        # Replay protection: same TOTP code cannot be verified twice
        self.client.force_authenticate(user=self.provider)
        secret = self.client.post("/api/v2/auth/2fa/setup/", {}, format="json").data["secret"]
        code = compute_totp(secret)
        first = self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        replay = self.client.post("/api/v2/auth/2fa/verify/", {"code": code}, format="json")
        self.assertEqual(replay.status_code, status.HTTP_400_BAD_REQUEST)

        # Teacher 2FA permission requires APPROVED LEARN membership + 2FA enabled
        perm = IsApprovedTeacherWith2FA()
        req = SimpleNamespace(user=self.provider)
        self.assertFalse(perm.has_permission(req, None))
        ProviderMembership.objects.create(
            user=self.provider,
            division=Division.LEARN,
            status=ProviderMembership.Status.APPROVED,
        )
        self.assertTrue(perm.has_permission(req, None))

        # Division-aware notification helper
        notif = notify_division_event(
            user=self.provider,
            division=Division.LEARN,
            event_category="TEACHER_APPLICATION",
            title="Link Learn application received",
            body="Your Link Learn verification is under review.",
        )
        self.assertEqual(notif.metadata["division"], Division.LEARN)
        self.assertEqual(notif.metadata["event_category"], "TEACHER_APPLICATION")
