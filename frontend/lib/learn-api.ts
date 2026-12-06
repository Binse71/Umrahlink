export interface LearnCategory {
  id: number;
  slug: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  image_path: string;
  sort_order: number;
}

export interface LearnQualification {
  id: number;
  title: string;
  institution: string;
  year: number | null;
}

export interface LearnOffer {
  id: number;
  title: string;
  category_slug: string;
  category_name_en: string;
  category_name_ar: string;
  duration_minutes: number;
  price_usd: string;
  is_trial: boolean;
  package_lessons_count: number | null;
  package_expiry_days: number | null;
}

export interface LearnTeacherSummary {
  id: number;
  display_name: string;
  headline: string;
  bio: string;
  country: string;
  spoken_languages: string[];
  gender: string;
  years_experience: number;
  photo_url: string;
  subjects: LearnCategory[];
  rating_average: string | null;
  total_reviews: number;
  starting_price_usd: string | null;
  starting_duration_minutes: number | null;
  is_verified: boolean;
}

export interface LearnTeacherDetail extends LearnTeacherSummary {
  teaching_approach: string;
  qualifications: LearnQualification[];
  offers: LearnOffer[];
  cancellation_policy: string;
}

export interface LearnTeacherListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: LearnTeacherSummary[];
}

export interface LearnTeacherFilters {
  q?: string;
  category?: string;
  min_price?: string;
  max_price?: string;
  gender?: string;
  language?: string;
  country?: string;
  min_rating?: string;
  ordering?: string;
  page?: number;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");

export async function fetchLearnCategories(): Promise<LearnCategory[]> {
  const res = await fetch(`${API_BASE}/v2/learn/categories/`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load categories (${res.status})`);
  }
  return res.json();
}

export async function fetchLearnTeachers(filters: LearnTeacherFilters = {}): Promise<LearnTeacherListResponse> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params.set(key, String(value).trim());
    }
  });
  const qs = params.toString();
  const url = `${API_BASE}/v2/learn/teachers/${qs ? `?${qs}` : ""}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to load teachers (${res.status})`);
  }
  return res.json();
}

export async function fetchLearnTeacherById(id: string | number): Promise<LearnTeacherDetail> {
  const res = await fetch(`${API_BASE}/v2/learn/teachers/${id}/`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(res.status === 404 ? "Teacher not found" : `Failed to load teacher (${res.status})`);
  }
  return res.json();
}

export interface PublicAvailabilitySlot {
  start_utc: string;
  end_utc: string;
  start_viewer: string;
  end_viewer: string;
  teacher_timezone: string;
  viewer_timezone: string;
}

export async function fetchPublicTeacherAvailability(
  id: string | number,
  viewerTz: string = "UTC"
): Promise<{ teacher_timezone: string; viewer_timezone: string; slots: PublicAvailabilitySlot[] }> {
  const res = await fetch(
    `${API_BASE}/v2/learn/teachers/${id}/availability/?viewer_tz=${encodeURIComponent(viewerTz)}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Failed to load availability");
  return res.json();
}

function authHeaders(token: string, json: boolean = true): HeadersInit {
  const h: Record<string, string> = { Authorization: `Token ${token}` };
  if (json) h["Content-Type"] = "application/json";
  return h;
}

async function parseOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data.detail ||
      (typeof data === "object" ? Object.values(data).flat().join(" ") : "") ||
      `Request failed (${res.status})`;
    throw new Error(String(msg));
  }
  return data;
}

export async function registerTeacherApplicant(payload: {
  email: string;
  password: string;
  legal_name: string;
  display_name: string;
  country: string;
  timezone: string;
  phone_contact?: string;
}) {
  const res = await fetch(`${API_BASE}/v2/learn/apply/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherOnboarding(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/onboarding/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function saveTeacherOnboardingDraft(token: string, payload: Record<string, unknown> | FormData) {
  const isForm = payload instanceof FormData;
  const res = await fetch(`${API_BASE}/v2/learn/teacher/onboarding/`, {
    method: "PATCH",
    headers: authHeaders(token, !isForm),
    body: isForm ? payload : JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function submitTeacherOnboarding(token: string, acceptTerms: boolean) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/onboarding/submit/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ accept_terms: acceptTerms }),
  });
  return parseOrThrow(res);
}

export async function addTeacherQualification(
  token: string,
  payload: { title: string; institution?: string; specialisation?: string; year?: number | null; supporting_document?: string | null }
) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/qualifications/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function deleteTeacherQualification(token: string, id: number) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/qualifications/${id}/`, {
    method: "DELETE",
    headers: authHeaders(token, false),
  });
  if (!res.ok) throw new Error("Failed to remove qualification");
}

export async function uploadPrivateLearnDocument(token: string, file: File, category: string = "VERIFICATION") {
  const form = new FormData();
  form.append("file", file);
  form.append("division", "LEARN");
  form.append("category", category);
  const res = await fetch(`${API_BASE}/v2/documents/`, {
    method: "POST",
    headers: authHeaders(token, false),
    body: form,
  });
  return parseOrThrow(res);
}

export async function setupTwoFactor(token: string) {
  const res = await fetch(`${API_BASE}/v2/auth/2fa/setup/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function verifyTwoFactor(token: string, code: string) {
  const res = await fetch(`${API_BASE}/v2/auth/2fa/verify/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ code }),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherOverview(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/overview/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function updateTeacherProfileManage(token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/profile/`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherOffers(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/offers/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createTeacherOffer(token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/offers/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function triggerTeacherOfferAction(token: string, id: number, action: "publish" | "unpublish" | "archive") {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/offers/${id}/${action}/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function fetchAvailabilityRules(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/rules/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createAvailabilityRule(
  token: string,
  payload: { day_of_week: number; start_time: string; end_time: string }
) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/rules/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function deleteAvailabilityRule(token: string, id: number) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/rules/${id}/`, {
    method: "DELETE",
    headers: authHeaders(token, false),
  });
  if (!res.ok) throw new Error("Failed to remove availability rule");
}

export async function fetchBlockedDates(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/blocked-dates/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createBlockedDate(token: string, payload: { date: string; reason?: string }) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/blocked-dates/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function deleteBlockedDate(token: string, id: number) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/availability/blocked-dates/${id}/`, {
    method: "DELETE",
    headers: authHeaders(token, false),
  });
  if (!res.ok) throw new Error("Failed to remove blocked date");
}

export async function fetchTeacherEarnings(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/earnings/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

// ---------------------------------------------------------------------------
// Phase 5.3 — Bookings, Packages, Payments & Google Meet APIs
// ---------------------------------------------------------------------------

export interface LearnRescheduleRequest {
  id: number;
  booking_id: number;
  requested_by_role: string;
  previous_start_utc: string;
  previous_end_utc: string;
  proposed_start_utc: string;
  proposed_end_utc: string;
  reason: string;
  is_late_request: boolean;
  preserves_cancellation_lock: boolean;
  status: string;
  expires_at: string;
}

export interface LearnBooking {
  id: number;
  student_id: number;
  student_name: string;
  teacher_id: number;
  teacher_name: string;
  offer_id: number;
  category_slug: string;
  category_name: string;
  booking_status: string;
  delivery_status: string;
  payment_status: string;
  settlement_status: string;
  dispute_status: string;
  start_utc: string;
  end_utc: string;
  duration_minutes: number;
  student_timezone: string;
  teacher_timezone: string;
  acceptance_deadline_at: string | null;
  payment_deadline_at: string | null;
  confirmed_at: string | null;
  teacher_confirmed_at: string | null;
  settlement_eligible_at: string | null;
  dispute_window_ends_at: string | null;
  is_trial: boolean;
  is_child_learner: boolean;
  learning_goal: string;
  reschedule_count: number;
  late_reschedule_cancellation_lock: boolean;
  currency: string;
  offer_title_snapshot: string;
  gross_amount_usd: string;
  platform_fee_usd: string;
  teacher_share_usd: string;
  refunded_amount_usd: string;
  reschedule_requests: LearnRescheduleRequest[];
  created_at: string;
}

export interface LearnPackagePurchase {
  id: number;
  teacher_id: number;
  teacher_name: string;
  offer_id: number;
  status: string;
  payment_status: string;
  pricing_policy_version?: string;
  total_lessons: number;
  duration_minutes: number;
  currency: string;
  original_package_price_usd: string;
  original_standard_unit_price_usd: string;
  per_lesson_value_usd: string;
  offer_title_snapshot: string;
  balances: {
    purchased: number;
    available: number;
    reserved: number;
    redeemed: number;
    refunded: number;
  };
  purchased_at: string | null;
  created_at: string;
}

export interface LearnClassroomData {
  booking_id: number;
  viewer_role: "STUDENT" | "TEACHER";
  offer_title: string;
  teacher_id: number;
  teacher_name: string;
  student_name: string;
  booking_status: string;
  delivery_status: string;
  payment_status: string;
  dispute_status: string;
  start_utc: string;
  end_utc: string;
  duration_minutes: number;
  student_timezone: string;
  teacher_timezone: string;
  is_trial: boolean;
  learning_goal: string;
  meeting: {
    status: string;
    provider: string;
    meet_url: string;
  };
  attendance: {
    teacher_checked_in_at: string | null;
    student_checked_in_at: string | null;
    no_show_reported_role: string;
    no_show_reported_at: string | null;
  };
  can_report_noshow: boolean;
  can_open_dispute: boolean;
  dispute_window_ends_at: string | null;
}

export async function fetchStudentBookings(token: string): Promise<LearnBooking[]> {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createLearnBooking(
  token: string,
  payload: {
    offer_id: number;
    start_utc: string;
    student_timezone: string;
    learning_goal?: string;
    is_child_learner?: boolean;
    idempotency_key?: string;
  }
): Promise<LearnBooking> {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchLearnBookingDetail(token: string, id: number | string): Promise<LearnBooking> {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${id}/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function cancelLearnBooking(token: string, id: number, reason = "") {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${id}/cancel/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res);
}

export async function requestLearnReschedule(
  token: string,
  bookingId: number,
  proposed_start_utc: string,
  reason = ""
) {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/reschedule/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ proposed_start_utc, reason }),
  });
  return parseOrThrow(res);
}

export async function respondLearnReschedule(token: string, rescheduleId: number, accept: boolean) {
  const res = await fetch(`${API_BASE}/v2/learn/reschedules/${rescheduleId}/respond/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ accept }),
  });
  return parseOrThrow(res);
}

export async function checkInLearnBooking(token: string, bookingId: number) {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/checkin/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function reportLearnNoShow(token: string, bookingId: number, reason = "") {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/report-noshow/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res);
}

export async function openLearnBookingDispute(token: string, bookingId: number, reason: string) {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/dispute/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherBookings(token: string): Promise<LearnBooking[]> {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/bookings/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function respondTeacherBooking(token: string, bookingId: number, accept: boolean, reason = "") {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/bookings/${bookingId}/respond/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ accept, reason }),
  });
  return parseOrThrow(res);
}

export async function completeTeacherBooking(token: string, bookingId: number) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/bookings/${bookingId}/complete/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function setTeacherBookingMeetLink(
  token: string,
  bookingId: number,
  payload: { meet_url?: string; use_google_calendar?: boolean }
) {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/meet-link/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchStudentPackages(token: string): Promise<LearnPackagePurchase[]> {
  const res = await fetch(`${API_BASE}/v2/learn/packages/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createLearnPackagePurchase(token: string, offerId: number, idempotencyKey?: string) {
  const res = await fetch(`${API_BASE}/v2/learn/packages/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ offer_id: offerId, idempotency_key: idempotencyKey || "" }),
  });
  return parseOrThrow(res);
}

export async function bookLessonWithPackage(
  token: string,
  packageId: number,
  payload: { start_utc: string; student_timezone: string; learning_goal?: string }
): Promise<LearnBooking> {
  const res = await fetch(`${API_BASE}/v2/learn/packages/${packageId}/book/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function initiateLearnBookingCheckout(token: string, bookingId: number, paymentMethod = "CARD") {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/checkout/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ payment_method: paymentMethod }),
  });
  return parseOrThrow(res);
}

export async function initiateLearnPackageCheckout(token: string, packageId: number, paymentMethod = "CARD") {
  const res = await fetch(`${API_BASE}/v2/learn/packages/${packageId}/checkout/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ payment_method: paymentMethod }),
  });
  return parseOrThrow(res);
}

export async function verifyLearnPayment(token: string, sessionId: string) {
  const res = await fetch(`${API_BASE}/v2/learn/payments/verify/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ session_id: sessionId }),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherPackages(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/packages/`, {
    headers: authHeaders(token, false),
  });
  return parseOrThrow(res);
}

export async function activateTeacherPackage(token: string, packageId: number) {
  const res = await fetch(`${API_BASE}/v2/learn/packages/${packageId}/activate/`, {
    method: "POST",
    headers: authHeaders(token),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherWithdrawals(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/withdrawals/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function requestTeacherWithdrawal(token: string, amountUsd: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/withdrawals/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ amount_usd: amountUsd }),
  });
  return parseOrThrow(res);
}

export async function fetchTeacherGoogleStatus(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/google/status/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function connectTeacherGoogle(token: string, code = "", state = "") {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/google/connect/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ code, state }),
  });
  return parseOrThrow(res);
}

export async function disconnectTeacherGoogle(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/teacher/google/disconnect/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function fetchLearnClassroom(token: string, bookingId: number | string): Promise<LearnClassroomData> {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/classroom/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

// ---------------------------------------------------------------------------
// Phase 5 Completion — Student Learning Workspace, Goals, Homework, Notes, Family
// ---------------------------------------------------------------------------

export async function fetchStudentWorkspace(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/student/workspace/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createLearningGoal(
  token: string,
  payload: { student_id: number; title: string; description?: string; target_date?: string | null; progress_percent?: number }
) {
  const res = await fetch(`${API_BASE}/v2/learn/goals/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function updateLearningGoal(
  token: string,
  goalId: number,
  payload: { progress_percent?: number; status?: string; description?: string }
) {
  const res = await fetch(`${API_BASE}/v2/learn/goals/${goalId}/`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function createHomework(
  token: string,
  payload: { student_id: number; booking_id?: number | null; goal_id?: number | null; title: string; instructions: string }
) {
  const res = await fetch(`${API_BASE}/v2/learn/homework/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function submitHomework(token: string, homeworkId: number, submission_text: string) {
  const res = await fetch(`${API_BASE}/v2/learn/homework/${homeworkId}/submit/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ submission_text }),
  });
  return parseOrThrow(res);
}

export async function reviewHomework(
  token: string,
  homeworkId: number,
  decision: "APPROVED" | "REVISION_REQUESTED",
  teacher_feedback = ""
) {
  const res = await fetch(`${API_BASE}/v2/learn/homework/${homeworkId}/review/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ decision, teacher_feedback }),
  });
  return parseOrThrow(res);
}

export async function createBookingNote(
  token: string,
  bookingId: number,
  content: string,
  is_private_teacher_note = false
) {
  const res = await fetch(`${API_BASE}/v2/learn/bookings/${bookingId}/notes/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ content, is_private_teacher_note }),
  });
  return parseOrThrow(res);
}

export async function fetchLearnerProfiles(token: string) {
  const res = await fetch(`${API_BASE}/v2/learn/learners/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createLearnerProfile(
  token: string,
  payload: { display_name: string; age_group: "ADULT" | "CHILD"; birth_year?: number | null; guardian_consent_accepted: boolean; learning_notes?: string }
) {
  const res = await fetch(`${API_BASE}/v2/learn/learners/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}
