from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .contributions import (
    ContributionCheckoutView,
    ContributionConfigView,
    ContributionWebhookView,
    StaffContributionListView,
)
from .staff_views import (
    StaffAuditLogView,
    StaffDisputeQueueView,
    StaffDisputeResolveView,
    StaffInterventionQueueView,
    StaffInterventionResolveView,
    StaffMembershipDecideView,
    StaffMembershipQueueView,
    StaffOverviewView,
    StaffPayoutAvailabilityView,
    StaffSettingsView,
    StaffWithdrawalDecideView,
    StaffWithdrawalQueueView,
)
from .unified_views import (
    UmrahOnboardingView,
    UnifiedAccountSettingsView,
    UnifiedBecomeProviderView,
    UnifiedCustomerOverviewView,
    UnifiedFinancesView,
    UnifiedProviderOverviewView,
)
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
    path("requests/", include("requests_div.urls")),
    path("staff/overview/", StaffOverviewView.as_view(), name="v2-staff-overview"),
    path("staff/contributions/", StaffContributionListView.as_view(), name="v2-staff-contributions"),
    path("contributions/config/", ContributionConfigView.as_view(), name="v2-contributions-config"),
    path("contributions/checkout/", ContributionCheckoutView.as_view(), name="v2-contributions-checkout"),
    path("contributions/webhook/", ContributionWebhookView.as_view(), name="v2-contributions-webhook"),
    path("staff/memberships/", StaffMembershipQueueView.as_view(), name="v2-staff-memberships"),
    path("staff/memberships/<int:pk>/decide/", StaffMembershipDecideView.as_view(), name="v2-staff-membership-decide"),
    path("staff/withdrawals/", StaffWithdrawalQueueView.as_view(), name="v2-staff-withdrawals"),
    path("staff/withdrawals/<uuid:pk>/decide/", StaffWithdrawalDecideView.as_view(), name="v2-staff-withdrawal-decide"),
    path("staff/interventions/", StaffInterventionQueueView.as_view(), name="v2-staff-interventions"),
    path("staff/interventions/<int:pk>/resolve/", StaffInterventionResolveView.as_view(), name="v2-staff-intervention-resolve"),
    path("staff/disputes/", StaffDisputeQueueView.as_view(), name="v2-staff-disputes"),
    path("staff/disputes/<int:pk>/resolve/", StaffDisputeResolveView.as_view(), name="v2-staff-dispute-resolve"),
    path("staff/settings/", StaffSettingsView.as_view(), name="v2-staff-settings"),
    path("staff/payout-availability/", StaffPayoutAvailabilityView.as_view(), name="v2-staff-payout-availability"),
    path("staff/audit/", StaffAuditLogView.as_view(), name="v2-staff-audit"),
    path("provider/apply/", UnifiedBecomeProviderView.as_view(), name="v2-unified-provider-apply"),
    path("umrah/apply/", UmrahOnboardingView.as_view(), name="v2-umrah-apply"),
    path("account/customer-overview/", UnifiedCustomerOverviewView.as_view(), name="v2-unified-customer-overview"),
    path("account/provider-overview/", UnifiedProviderOverviewView.as_view(), name="v2-unified-provider-overview"),
    path("account/finances/", UnifiedFinancesView.as_view(), name="v2-unified-finances"),
    path("account/settings/", UnifiedAccountSettingsView.as_view(), name="v2-unified-account-settings"),
    path("", include(router.urls)),
]
