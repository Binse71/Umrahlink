from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone as dj_timezone
from rest_framework.test import APITestCase

from bookings.models import PaymentWebhookEvent
from core.finance import get_provider_balances
from core.models import Division, ProviderMembership

from .models import (
    OrderInterventionRequest,
    ProfessionalProfile,
    RequestCategory,
    RequestOrder,
    RequestPackage,
    RequestService,
)
from .services import (
    handle_requests_stripe_webhook_event,
    process_requests_settlements,
    request_stalled_intervention,
)

User = get_user_model()


class Phase6LinkRequestsTests(APITestCase):
    def setUp(self):
        self.cat_tech = RequestCategory.objects.create(
            slug="technology-development",
            name_en="Technology & Development",
            name_ar="التقنية والتطوير",
            sort_order=1,
        )
        self.provider_user = User.objects.create_user(
            username="req_prov",
            email="reqprov@example.com",
            password="StrongPassword123!",
            role="PROVIDER",
            is_active=True,
        )
        m = ProviderMembership.objects.create(
            user=self.provider_user,
            division=Division.REQUESTS,
            status=ProviderMembership.Status.APPROVED,
        )
        self.prof = ProfessionalProfile.objects.create(
            membership=m,
            provider_type=ProfessionalProfile.ProviderType.BUSINESS,
            display_name="Riyadh Digital Studio",
            business_name="Riyadh Digital LLC",
            country="Saudi Arabia",
            supports_remote=True,
            supports_onsite_saudi=True,
            application_status=ProfessionalProfile.ApplicationStatus.APPROVED,
            is_discoverable=True,
        )
        self.service = RequestService.objects.create(
            provider=self.prof,
            category=self.cat_tech,
            title="Next.js Landing Page",
            description="Complete responsive landing page.",
            base_price_usd=Decimal("200.00"),
            delivery_days=5,
            included_revisions=2,
            supports_onsite_saudi=False,
        )
        self.package = RequestPackage.objects.create(
            service=self.service,
            name="Premium Multi-Page",
            price_usd=Decimal("500.00"),
            delivery_days=10,
            included_revisions=3,
        )
        self.customer = User.objects.create_user(
            username="req_cust",
            email="reqcust@example.com",
            password="StrongPassword123!",
            role="CUSTOMER",
            is_active=True,
        )

    def test_direct_order_stripe_webhook_deliverable_revision_approval_and_settlement(self):
        self.client.force_authenticate(user=self.customer)
        # Create order from package ($500 -> $40 fee / $460 provider)
        o_resp = self.client.post(
            "/api/v2/requests/orders/",
            {"service_id": self.service.id, "package_id": self.package.id, "requirements": "Build 5 pages"},
            format="json",
        )
        self.assertEqual(o_resp.status_code, 201)
        order_id = o_resp.data["id"]
        self.assertEqual(o_resp.data["platform_fee_usd"], "40.00")
        self.assertEqual(o_resp.data["provider_share_usd"], "460.00")

        # Messaging blocked before payment
        self.assertEqual(self.client.get(f"/api/v2/requests/orders/{order_id}/messages/").status_code, 403)

        # Provider accepts
        self.client.force_authenticate(user=self.provider_user)
        acc = self.client.post(f"/api/v2/requests/provider/orders/{order_id}/respond/", {"accept": True}, format="json")
        self.assertEqual(acc.status_code, 200)
        self.assertEqual(acc.data["order_status"], RequestOrder.OrderStatus.ACCEPTED_AWAITING_PAYMENT)

        # Signed Stripe webhook confirms payment
        wh = handle_requests_stripe_webhook_event(
            stripe_event={"id": "evt_req_1", "type": "checkout.session.completed"},
            stripe_event_id="evt_req_1",
            stripe_object={
                "id": "cs_req_1",
                "amount_total": 50000,
                "metadata": {"division": "REQUESTS", "requests_order_id": str(order_id)},
            },
            mapped_event_type=PaymentWebhookEvent.EventType.PAYMENT_SUCCEEDED,
        )
        self.assertEqual(wh.status_code, 200)

        # Messaging now open
        self.client.force_authenticate(user=self.customer)
        m_resp = self.client.post(
            f"/api/v2/requests/orders/{order_id}/messages/", {"body": "Specs attached."}, format="json"
        )
        self.assertEqual(m_resp.status_code, 201)

        # Provider delivers v1 -> customer requests revision -> provider delivers v2 -> customer explicitly approves
        self.client.force_authenticate(user=self.provider_user)
        d1 = self.client.post(
            f"/api/v2/requests/provider/orders/{order_id}/deliver/", {"summary": "v1 build"}, format="json"
        )
        self.assertEqual(d1.status_code, 201)
        self.assertEqual(d1.data["version"], 1)

        self.client.force_authenticate(user=self.customer)
        rev = self.client.post(
            f"/api/v2/requests/orders/{order_id}/revision/", {"reason": "Adjust hero spacing"}, format="json"
        )
        self.assertEqual(rev.status_code, 201)

        self.client.force_authenticate(user=self.provider_user)
        d2 = self.client.post(
            f"/api/v2/requests/provider/orders/{order_id}/deliver/", {"summary": "v2 updated"}, format="json"
        )
        self.assertEqual(d2.data["version"], 2)

        self.client.force_authenticate(user=self.customer)
        app = self.client.post(f"/api/v2/requests/orders/{order_id}/approve/", {}, format="json")
        self.assertEqual(app.status_code, 200)
        self.assertEqual(app.data["order_status"], RequestOrder.OrderStatus.COMPLETED)

        # Settlement blocked at +1 day, released at +4 days
        order = RequestOrder.objects.get(pk=order_id)
        self.assertEqual(process_requests_settlements(now=order.approved_at + timedelta(days=1)), 0)
        self.assertEqual(process_requests_settlements(now=order.approved_at + timedelta(days=4)), 1)
        bal = get_provider_balances(self.provider_user, Division.REQUESTS)
        self.assertEqual(Decimal(bal["available"]), Decimal("460.00"))

        # Review updates provider rating
        r_resp = self.client.post(
            f"/api/v2/requests/orders/{order_id}/review/",
            {"rating": 5, "comment": "Delivered cleanly!"},
            format="json",
        )
        self.assertEqual(r_resp.status_code, 201)
        self.prof.refresh_from_db()
        self.assertEqual(self.prof.rating_average, Decimal("5.00"))

    def test_custom_quotation_and_7day_intervention_no_auto_release(self):
        self.client.force_authenticate(user=self.customer)
        q_resp = self.client.post(
            "/api/v2/requests/quotations/",
            {"provider_id": self.prof.id, "title": "Custom ERP", "requirements": "Arabic/English dashboard"},
            format="json",
        )
        self.assertEqual(q_resp.status_code, 201)
        q_id = q_resp.data["id"]

        self.client.force_authenticate(user=self.provider_user)
        off = self.client.post(
            f"/api/v2/requests/provider/quotations/{q_id}/offer/",
            {
                "scope_summary": "Full custom ERP",
                "deliverables": "Source + deployment docs",
                "fixed_price_usd": "1000.00",
                "delivery_days": 14,
                "included_revisions": 2,
            },
            format="json",
        )
        self.assertEqual(off.status_code, 201)

        self.client.force_authenticate(user=self.customer)
        acc = self.client.post(f"/api/v2/requests/quotations/offers/{off.data['id']}/accept/", {}, format="json")
        self.assertEqual(acc.status_code, 201)
        order = RequestOrder.objects.get(pk=acc.data["id"])
        order.order_status = RequestOrder.OrderStatus.DELIVERED
        order.payment_status = RequestOrder.PaymentStatus.PAID
        now = dj_timezone.now()
        order.delivered_at = now
        order.intervention_eligible_at = now + timedelta(days=7)
        order.save()

        # Before 7 days -> rejected
        with self.assertRaises(Exception):
            request_stalled_intervention(order=order, provider_user=self.provider_user, reason="Early", now=now + timedelta(days=3))

        # At 7 days -> opens intervention, freezes settlement, NEVER auto-releases
        req = request_stalled_intervention(
            order=order, provider_user=self.provider_user, reason="No customer response for 7 days", now=now + timedelta(days=7, hours=1)
        )
        self.assertEqual(req.status, OrderInterventionRequest.Status.OPEN)
        order.refresh_from_db()
        self.assertEqual(order.settlement_status, RequestOrder.SettlementStatus.FROZEN)
        self.assertEqual(order.order_status, RequestOrder.OrderStatus.DISPUTED)

    def test_public_service_filters_and_service_detail_endpoint(self):
        self.prof.languages = ["English", "Arabic"]
        self.prof.rating_average = Decimal("4.80")
        self.prof.total_reviews = 2
        self.prof.save(update_fields=["languages", "rating_average", "total_reviews"])

        res_match = self.client.get(
            "/api/v2/requests/services/?category=technology-development&language=Arabic&country=Saudi+Arabia&min_rating=4.5&service_mode=remote"
        )
        self.assertEqual(res_match.status_code, 200)
        self.assertEqual(len(res_match.data), 1)
        self.assertEqual(res_match.data[0]["provider_country"], "Saudi Arabia")

        res_miss = self.client.get("/api/v2/requests/services/?language=French")
        self.assertEqual(res_miss.status_code, 200)
        self.assertEqual(len(res_miss.data), 0)

        res_bad = self.client.get("/api/v2/requests/services/?min_price=not-a-number")
        self.assertEqual(res_bad.status_code, 400)

        detail = self.client.get(f"/api/v2/requests/services/{self.service.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["provider"]["display_name"], "Riyadh Digital Studio")
        self.assertEqual(len(detail.data["packages"]), 1)
