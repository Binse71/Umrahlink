from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    LedgerEntryViewSet,
    PrivateDocumentViewSet,
    ProviderBalanceView,
    ProviderMembershipViewSet,
    SecurityAuditEventViewSet,
    SessionRevokeView,
    TwoFactorSetupView,
    TwoFactorStatusView,
    TwoFactorVerifyView,
    VerificationSubmissionViewSet,
    WithdrawalRequestViewSet,
)

router = DefaultRouter()
router.register(r"memberships", ProviderMembershipViewSet, basename="v2-memberships")
router.register(r"verifications", VerificationSubmissionViewSet, basename="v2-verifications")
router.register(r"documents", PrivateDocumentViewSet, basename="v2-documents")
router.register(r"finance/ledger", LedgerEntryViewSet, basename="v2-ledger")
router.register(r"withdrawals", WithdrawalRequestViewSet, basename="v2-withdrawals")
router.register(r"audit", SecurityAuditEventViewSet, basename="v2-audit")

urlpatterns = [
    path("finance/balances/", ProviderBalanceView.as_view(), name="v2-balances"),
    path("auth/2fa/status/", TwoFactorStatusView.as_view(), name="v2-2fa-status"),
    path("auth/2fa/setup/", TwoFactorSetupView.as_view(), name="v2-2fa-setup"),
    path("auth/2fa/verify/", TwoFactorVerifyView.as_view(), name="v2-2fa-verify"),
    path("auth/sessions/revoke/", SessionRevokeView.as_view(), name="v2-sessions-revoke"),
    path("learn/", include("learn.urls")),
    path("", include(router.urls)),
]
