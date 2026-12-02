from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .booking_views import (
    BookingCancelView,
    BookingCheckInView,
    BookingDetailView,
    BookingNoShowReportView,
    BookingRescheduleCreateView,
    RescheduleRespondView,
    StudentBookingListCreateView,
    TeacherBookingCompleteView,
    TeacherBookingListView,
    TeacherBookingRespondView,
)
from .meet_views import (
    BookingClassroomView,
    BookingMeetLinkView,
    TeacherGoogleConnectView,
    TeacherGoogleDisconnectView,
    TeacherGoogleStatusView,
)
from .package_views import (
    PackageBookLessonView,
    PackageCancelView,
    PackageDetailView,
    StudentPackageListCreateView,
)
from .payment_views import (
    BookingCheckoutView,
    BookingDisputeCreateView,
    InternalExpireOverdueView,
    InternalReleaseSettlementsView,
    LearnCheckoutVerifyView,
    PackageCheckoutView,
    TeacherWithdrawalListCreateView,
)
from .phase54_views import (
    BookingMessageListCreateView,
    BookingReviewCreateView,
    LearnerProfileDetailView,
    LearnerProfileListCreateView,
    PublicTeacherReviewsView,
)
from .views import (
    LearningCategoryViewSet,
    PublicTeacherViewSet,
    StaffTeacherApplicationViewSet,
    TeacherApplyRegisterView,
    TeacherAvailabilityRuleViewSet,
    TeacherBlockedDateViewSet,
    TeacherEarningsView,
    TeacherOfferViewSet,
    TeacherOnboardingSubmitView,
    TeacherOnboardingView,
    TeacherOverviewView,
    TeacherProfileManageView,
    TeacherQualificationViewSet,
)

router = DefaultRouter()
router.register(r"categories", LearningCategoryViewSet, basename="learn-categories")
router.register(r"teachers", PublicTeacherViewSet, basename="learn-teachers")
router.register(r"teacher/qualifications", TeacherQualificationViewSet, basename="learn-teacher-qualifications")
router.register(r"teacher/offers", TeacherOfferViewSet, basename="learn-teacher-offers")
router.register(r"teacher/availability/rules", TeacherAvailabilityRuleViewSet, basename="learn-availability-rules")
router.register(r"teacher/availability/blocked-dates", TeacherBlockedDateViewSet, basename="learn-blocked-dates")
router.register(r"staff/applications", StaffTeacherApplicationViewSet, basename="learn-staff-applications")

urlpatterns = [
    path("apply/register/", TeacherApplyRegisterView.as_view(), name="learn-apply-register"),
    path("teacher/onboarding/", TeacherOnboardingView.as_view(), name="learn-teacher-onboarding"),
    path("teacher/onboarding/submit/", TeacherOnboardingSubmitView.as_view(), name="learn-teacher-onboarding-submit"),
    path("teacher/overview/", TeacherOverviewView.as_view(), name="learn-teacher-overview"),
    path("teacher/profile/", TeacherProfileManageView.as_view(), name="learn-teacher-profile"),
    path("teacher/earnings/", TeacherEarningsView.as_view(), name="learn-teacher-earnings"),
    path("bookings/", StudentBookingListCreateView.as_view(), name="learn-bookings"),
    path("bookings/<int:pk>/", BookingDetailView.as_view(), name="learn-booking-detail"),
    path("bookings/<int:pk>/cancel/", BookingCancelView.as_view(), name="learn-booking-cancel"),
    path("bookings/<int:pk>/reschedule/", BookingRescheduleCreateView.as_view(), name="learn-booking-reschedule"),
    path("bookings/<int:pk>/checkin/", BookingCheckInView.as_view(), name="learn-booking-checkin"),
    path("bookings/<int:pk>/report-noshow/", BookingNoShowReportView.as_view(), name="learn-booking-report-noshow"),
    path("reschedules/<int:pk>/respond/", RescheduleRespondView.as_view(), name="learn-reschedule-respond"),
    path("teacher/bookings/", TeacherBookingListView.as_view(), name="learn-teacher-bookings"),
    path("teacher/bookings/<int:pk>/respond/", TeacherBookingRespondView.as_view(), name="learn-teacher-booking-respond"),
    path("teacher/bookings/<int:pk>/complete/", TeacherBookingCompleteView.as_view(), name="learn-teacher-booking-complete"),
    path("packages/", StudentPackageListCreateView.as_view(), name="learn-packages"),
    path("packages/<int:pk>/", PackageDetailView.as_view(), name="learn-package-detail"),
    path("packages/<int:pk>/book/", PackageBookLessonView.as_view(), name="learn-package-book"),
    path("packages/<int:pk>/cancel/", PackageCancelView.as_view(), name="learn-package-cancel"),
    path("bookings/<int:pk>/checkout/", BookingCheckoutView.as_view(), name="learn-booking-checkout"),
    path("bookings/<int:pk>/dispute/", BookingDisputeCreateView.as_view(), name="learn-booking-dispute"),
    path("bookings/<int:pk>/meet-link/", BookingMeetLinkView.as_view(), name="learn-booking-meet-link"),
    path("bookings/<int:pk>/classroom/", BookingClassroomView.as_view(), name="learn-booking-classroom"),
    path("bookings/<int:pk>/review/", BookingReviewCreateView.as_view(), name="learn-booking-review"),
    path("bookings/<int:pk>/messages/", BookingMessageListCreateView.as_view(), name="learn-booking-messages"),
    path("learners/", LearnerProfileListCreateView.as_view(), name="learn-learners"),
    path("learners/<int:pk>/", LearnerProfileDetailView.as_view(), name="learn-learner-detail"),
    path("teachers/<int:pk>/reviews/", PublicTeacherReviewsView.as_view(), name="learn-teacher-reviews"),
    path("packages/<int:pk>/checkout/", PackageCheckoutView.as_view(), name="learn-package-checkout"),
    path("payments/verify/", LearnCheckoutVerifyView.as_view(), name="learn-payments-verify"),
    path("teacher/withdrawals/", TeacherWithdrawalListCreateView.as_view(), name="learn-teacher-withdrawals"),
    path("teacher/google/status/", TeacherGoogleStatusView.as_view(), name="learn-teacher-google-status"),
    path("teacher/google/connect/", TeacherGoogleConnectView.as_view(), name="learn-teacher-google-connect"),
    path("teacher/google/disconnect/", TeacherGoogleDisconnectView.as_view(), name="learn-teacher-google-disconnect"),
    path("internal/expire-overdue/", InternalExpireOverdueView.as_view(), name="learn-internal-expire"),
    path("internal/release-settlements/", InternalReleaseSettlementsView.as_view(), name="learn-internal-release"),
    path("", include(router.urls)),
]
