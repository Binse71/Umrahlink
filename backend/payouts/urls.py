from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminProviderPayoutProfilesViewSet,
    PayoutEligibilityView,
    PayoutLedgerViewSet,
    ProviderPayoutProfileMeView,
    StripeConnectLoginLinkView,
    StripeConnectOnboardView,
    StripeConnectStatusView,
    StripeConnectWebhookView,
)

router = DefaultRouter()
router.register(r"ledger", PayoutLedgerViewSet, basename="payout-ledger")
router.register(r"admin/provider-profiles", AdminProviderPayoutProfilesViewSet, basename="admin-provider-payout-profiles")

urlpatterns = [
    path("eligibility/", PayoutEligibilityView.as_view(), name="payout-eligibility"),
    path("connect/status/", StripeConnectStatusView.as_view(), name="payout-connect-status"),
    path("connect/onboard/", StripeConnectOnboardView.as_view(), name="payout-connect-onboard"),
    path("connect/login-link/", StripeConnectLoginLinkView.as_view(), name="payout-connect-login-link"),
    path("connect/webhook/", StripeConnectWebhookView.as_view(), name="payout-connect-webhook"),
    path("profile/", ProviderPayoutProfileMeView.as_view(), name="payout-profile-me"),
    path("", include(router.urls)),
]
