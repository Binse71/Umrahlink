const API_BASE_FROM_ENV = process.env.NEXT_PUBLIC_API_BASE_URL;
const API_FALLBACK_BASE = "https://umrahlink-backend-binse71umrahlink.vercel.app/api";

export function resolveApiBaseUrl() {
  if (typeof window !== "undefined" && window.location.hostname.endsWith("linkumrah.com")) {
    return `${window.location.protocol}//${window.location.host}/backend-api`;
  }

  if (API_BASE_FROM_ENV && API_BASE_FROM_ENV.length > 0) {
    return API_BASE_FROM_ENV;
  }

  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8000/api`;
  }

  return "http://127.0.0.1:8000/api";
}

function resolveFallbackApiBaseUrl(primaryBaseUrl: string) {
  if (typeof window !== "undefined" && window.location.hostname.endsWith("linkumrah.com")) {
    return null;
  }
  if (primaryBaseUrl === API_FALLBACK_BASE) {
    return null;
  }
  return API_FALLBACK_BASE;
}

export type UserRole = "CUSTOMER" | "PROVIDER" | "ADMIN";
export type WorkspaceMode = "CUSTOMER" | "PROVIDER";
export type ServiceType = "UMRAH_BADAL" | "ZIYARAH_GUIDE" | "UMRAH_ASSISTANT";
export type CityScope = "MAKKAH" | "MADINAH";
export type PaymentMethod = "CARD" | "APPLE_PAY";

export interface UserCapabilities {
  can_buy: boolean;
  is_staff: boolean;
  has_provider_record: boolean;
  approved_divisions: string[];
  memberships: Array<{ division: string; status: string }>;
}

export interface ApiUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  role: UserRole;
  active_workspace_mode?: WorkspaceMode;
  capabilities?: UserCapabilities;
  is_banned: boolean;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface ProviderProfile {
  id: number;
  professional_name: string;
  bio: string;
  city: string;
  languages: string[];
  profile_photo_url: string;
  years_experience: number;
  rating_average: string;
  total_reviews: number;
  is_accepting_bookings: boolean;
  verification_status: string;
  services_count: number;
}

export interface Service {
  id: number;
  provider: number;
  provider_name: string;
  provider_rating: string;
  provider_photo_url: string;
  service_type: ServiceType;
  title: string;
  description: string;
  city_scope: CityScope;
  ziyarah_places: string[];
  languages: string[];
  price_amount: string;
  currency: string;
  duration_hours: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Booking {
  id: number;
  reference: string;
  display_reference: string;
  customer: number;
  customer_name: string;
  provider: number;
  provider_user_id: number;
  provider_name: string;
  service: number;
  service_type: ServiceType;
  service_title: string;
  service_currency: string;
  availability_slot: number | null;
  availability_start_at: string | null;
  availability_end_at: string | null;
  requested_language: string;
  travel_date: string | null;
  ziyarah_place: string;
  notes: string;
  umrah_badal_reason: "SICK" | "ELDERLY" | "DECEASED" | "";
  umrah_badal_for_name: string;
  umrah_badal_paid_by_name: string;
  umrah_badal_relationship:
    | "MOTHER"
    | "FATHER"
    | "HUSBAND"
    | "WIFE"
    | "SON"
    | "DAUGHTER"
    | "BROTHER"
    | "SISTER"
    | "GRANDFATHER"
    | "GRANDMOTHER"
    | "UNCLE"
    | "AUNT"
    | "OTHER"
    | "";
  status: string;
  escrow_status: string;
  pricing_policy_version?: string;
  subtotal_amount: string;
  platform_fee: string;
  processing_fee_amount?: string;
  total_amount: string;
  provider_net_amount?: string;
  payment_reference: string;
  cancellation_reason: string;
  acceptance_deadline_at: string | null;
  provider_completed_confirmed_at: string | null;
  customer_completed_confirmed_at: string | null;
  provider_completion_confirmed: boolean;
  customer_completion_confirmed: boolean;
  ready_for_escrow_release: boolean;
  umrah_badal_evidence: BookingUmrahBadalEvidence[];
  umrah_badal_evidence_complete: boolean;
  settlement_closed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingUmrahBadalEvidence {
  id: number;
  evidence_type: "MIQAT" | "TAWAF" | "SAYII" | "CUTTING_HAIR";
  video_upload: string;
  video_url: string;
  note: string;
  uploaded_by: number;
  uploaded_by_name: string;
  customer_downloaded_at?: string | null;
  customer_download_confirmed?: boolean;
  customer_download_confirmed_at?: string | null;
  video_deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingStatusEvent {
  id: number;
  from_status: string;
  to_status: string;
  note: string;
  changed_by: number | null;
  created_at: string;
}

export interface PaymentWebhookEvent {
  id: number;
  event_type: "PAYMENT_SUCCEEDED" | "PAYMENT_FAILED" | "PAYMENT_REFUNDED";
  external_reference: string;
  payload: Record<string, unknown>;
  processed: boolean;
  received_at: string;
  processed_at: string | null;
}

export interface StripeInitializeResponse {
  booking_id: number;
  merchant_reference: string;
  order_tracking_id: string;
  checkout_session_id: string;
  redirect_url: string;
  payment_method: PaymentMethod;
  provider: "STRIPE";
  webhook_url: string;
}

export interface StripeVerifyResponse {
  detail: string;
  booking_id: number;
  merchant_reference: string;
  order_tracking_id: string;
  checkout_session_id: string;
  payment_status: string;
  session_status: string;
  event_type: string;
  escrow_status: string;
  booking_status: string;
  provider: "STRIPE";
}

export interface BookingThread {
  id: number;
  booking: number;
  booking_reference: string;
  customer: number;
  provider: number;
  provider_name: string;
  is_closed: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  thread: number;
  sender: number;
  sender_name: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface DisputeEvidence {
  id: number;
  file_url: string;
  file_upload: string | null;
  resolved_file_url: string;
  note: string;
  uploaded_by: number;
  uploader_name: string;
  created_at: string;
}

export interface Dispute {
  id: number;
  booking: number;
  booking_reference: string;
  opened_by: number;
  opened_by_name: string;
  status: string;
  requested_resolution: "REFUND" | "RELEASE" | "PARTIAL" | "OTHER";
  reason: string;
  admin_decision: string;
  admin_note: string;
  resolved_by: number | null;
  resolved_at: string | null;
  evidence_items: DisputeEvidence[];
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: number;
  booking: number | null;
  service: number;
  provider: number;
  provider_name: string;
  customer: number;
  customer_name: string;
  rating: number;
  comment: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProviderAvailability {
  id: number;
  provider: number;
  provider_name: string;
  service_type: ServiceType;
  city_scope: CityScope;
  languages: string[];
  start_at: string;
  end_at: string;
  is_available: boolean;
  booked_by: number | null;
  created_at: string;
  updated_at: string;
}

export interface AdminProviderProfile {
  id: number;
  user: ApiUser;
  professional_name: string;
  bio: string;
  city: string;
  base_locations: string[];
  supported_languages: string[];
  profile_photo_url: string;
  years_experience: number;
  credentials_summary: string;
  payout_method: "" | "SAUDI_BANK" | "MPESA" | "USDT";
  payout_updated_at: string | null;
  payout_details: Record<string, unknown>;
  is_accepting_bookings: boolean;
  verification_status: string;
  rating_average: string;
  total_reviews: number;
  created_at: string;
  updated_at: string;
}

export interface ProviderPayoutProfile {
  id: number;
  provider_id: number;
  provider_name: string;
  method: "SAUDI_BANK" | "MPESA" | "USDT";
  bank_account_name: string;
  bank_name: string;
  saudi_iban: string;
  mpesa_full_name: string;
  mpesa_phone: string;
  usdt_network: "" | "TRC20" | "ERC20";
  usdt_wallet_address: string;
  created_at: string;
  updated_at: string;
}

export interface PayoutLedger {
  id: number;
  provider: number;
  provider_name: string;
  booking: number;
  booking_reference: string;
  gross_amount: string;
  platform_fee: string;
  net_amount: string;
  status: "PENDING" | "APPROVED" | "PAID" | "FAILED";
  payout_method: "" | "SAUDI_BANK" | "MPESA" | "USDT";
  payout_details_snapshot: Record<string, unknown>;
  payout_date: string | null;
  admin_note: string;
  approved_by: number | null;
  approved_by_name: string;
  approved_at: string | null;
  paid_by: number | null;
  paid_by_name: string;
  paid_at: string | null;
  payout_window_start_at: string | null;
  payout_window_end_at: string | null;
  payout_window_state: "NOT_STARTED" | "EARLY_HOLD" | "IN_WINDOW" | "OVERDUE";
  created_at: string;
  updated_at: string;
}

export interface NotificationItem {
  id: number;
  event_type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  actor: number | null;
  actor_name: string;
  created_at: string;
}

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const data = error.data as Record<string, unknown> | undefined;
    const detail = data?.detail;
    if (typeof detail === "string" && detail.length > 0) {
      const normalized = detail.trim().toLowerCase();
      const lowered = detail.toLowerCase();
      if (
        lowered.includes("load failed") ||
        lowered.includes("failed to fetch") ||
        lowered.includes("networkerror")
      ) {
        return `Cannot reach backend API. Make sure Django is running at ${resolveApiBaseUrl()}.`;
      }
      if (normalized.includes("<!doctype html") || normalized.includes("<html")) {
        return "Server error. Please try again in a moment.";
      }
      return detail;
    }
    if (error.status >= 500) {
      return "Server error. Please try again in a moment.";
    }
    if (error.status === 413) {
      return "Uploaded image is too large. Please choose a smaller photo.";
    }
    if (data && typeof data === "object") {
      const firstEntry = Object.values(data)[0];
      if (Array.isArray(firstEntry) && typeof firstEntry[0] === "string") {
        return firstEntry[0];
      }
      if (typeof firstEntry === "string") {
        return firstEntry;
      }
    }
    return `${error.message} (HTTP ${error.status})`;
  }

  if (error instanceof Error) {
    const lowered = error.message.toLowerCase();
    if (lowered.includes("load failed") || lowered.includes("failed to fetch")) {
      return `Cannot reach backend API. Make sure Django is running at ${resolveApiBaseUrl()}.`;
    }
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

function toQueryString(params: Record<string, string | number | undefined | null>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && `${value}`.length > 0) {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function request<T>(
  path: string,
  options: {
    method?: Method;
    token?: string;
    body?: unknown;
    formData?: FormData;
    skipAuthRedirect?: boolean;
  } = {}
): Promise<T> {
  const { method = "GET", token, body, formData, skipAuthRedirect = false } = options;
  const apiBaseUrl = resolveApiBaseUrl();
  const fallbackApiBaseUrl = resolveFallbackApiBaseUrl(apiBaseUrl);
  const headers: Record<string, string> = {
    Accept: "application/json"
  };

  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  const init: RequestInit = {
    method,
    headers,
    cache: "no-store"
  };

  if (body !== undefined && formData !== undefined) {
    throw new ApiError("Cannot send both JSON body and form data.", 0);
  }

  if (formData !== undefined) {
    init.body = formData;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  async function fetchFrom(baseUrl: string) {
    return fetch(`${baseUrl}${path}`, init);
  }

  let response: Response;
  try {
    response = await fetchFrom(apiBaseUrl);
  } catch (error) {
    if (fallbackApiBaseUrl) {
      try {
        response = await fetchFrom(fallbackApiBaseUrl);
      } catch (fallbackError) {
        throw new ApiError(
          `Cannot reach backend API at ${apiBaseUrl}. Make sure Django is running.`,
          0,
          { detail: fallbackError instanceof Error ? fallbackError.message : "Network request failed." }
        );
      }
    } else {
      throw new ApiError(
        `Cannot reach backend API at ${apiBaseUrl}. Make sure Django is running.`,
        0,
        { detail: error instanceof Error ? error.message : "Network request failed." }
      );
    }
  }

  const raw = await response.text();
  let data: unknown;
  if (raw) {
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      data = { detail: raw.slice(0, 500) };
    }
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      !skipAuthRedirect &&
      typeof window !== "undefined"
    ) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      const inAuthArea =
        currentPath.startsWith("/signin") ||
        currentPath.startsWith("/signup") ||
        currentPath.startsWith("/auth") ||
        currentPath.startsWith("/password/");
      if (!inAuthArea) {
        window.localStorage.removeItem("umrah_link_token");
        window.localStorage.removeItem("umrah_link_user");
        window.sessionStorage.removeItem("umrah_link_token");
        window.sessionStorage.removeItem("umrah_link_user");
        const next = encodeURIComponent(currentPath || "/dashboard");
        window.location.replace(`/signin?session_expired=1&next=${next}`);
      }
    }
    throw new ApiError(response.statusText || "Request failed", response.status, data);
  }

  return data as T;
}

export function registerUnified(payload: {
  username: string;
  email: string;
  password: string;
  password_confirm: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  workspace_mode?: WorkspaceMode;
}) {
  return request<AuthResponse>("/auth/register/", { method: "POST", body: payload, skipAuthRedirect: true });
}

export function updateWorkspaceMode(token: string, active_workspace_mode: WorkspaceMode) {
  return request<ApiUser>("/auth/workspace-mode/", {
    method: "PATCH",
    token,
    body: { active_workspace_mode },
  });
}

export function fetchUnifiedProviderApplyStatus(token: string) {
  return request<{
    divisions: Record<string, { id?: number; division: string; status: string; notes?: string }>;
    reusable_documents: Array<{ id: string; category: string; original_filename: string; created_at: string }>;
  }>("/v2/provider/apply/", { method: "GET", token });
}

export function submitUnifiedProviderApply(
  token: string,
  payload: {
    divisions: string[];
    display_name?: string;
    bio?: string;
    city?: string;
    country?: string;
    provider_type?: string;
    document_id?: string;
    notes?: string;
  }
) {
  return request<{ applied: Array<{ division: string; status: string }> }>("/v2/provider/apply/", {
    method: "POST",
    token,
    body: payload,
  });
}

export function fetchCustomerOverview(token: string) {
  return request<{
    counts?: { upcoming_bookings: number; active_lessons: number; active_projects: number };
    umrah_bookings: any[];
    learn_bookings: any[];
    learn_packages?: any[];
    request_orders: any[];
    quotation_requests?: any[];
    two_factor?: { is_enabled: boolean; is_mandatory: boolean };
  }>(
    "/v2/account/customer-overview/",
    { method: "GET", token }
  );
}

export function fetchProviderOverview(token: string) {
  return request<{
    memberships: Record<string, string>;
    division_details?: Record<string, {
      division: string;
      status: string;
      notes?: string;
      updated_at?: string | null;
      profile_completed: boolean;
      is_discoverable: boolean;
    }>;
    balances: Record<string, Record<string, string>>;
    counts: {
      umrah_bookings: number;
      learn_lessons: number;
      request_orders: number;
      active_orders?: number;
      upcoming_bookings?: number;
      completed_services?: number;
      approved_divisions?: number;
    };
    has_historical_finances?: boolean;
    recent_activity?: Array<{
      division: string;
      id: number | string;
      title: string;
      status: string;
      amount: string;
      currency: string;
      timestamp: string;
    }>;
    actions_requiring_attention?: Array<{
      division: string;
      type: string;
      message: string;
    }>;
    two_factor?: { is_enabled: boolean; is_mandatory: boolean };
    payout_configured?: boolean;
  }>("/v2/account/provider-overview/", { method: "GET", token });
}

export function fetchUnifiedFinances(token: string, division: "ALL" | "UMRAH" | "LEARN" | "REQUESTS" = "ALL") {
  return request<{
    division: string;
    has_historical_finances?: boolean;
    summary: {
      available: string;
      pending: string;
      reserved: string;
      frozen: string;
      total_withdrawn: string;
      platform_fees: string;
      lifetime_earnings: string;
    };
    earnings_by_division: Record<string, Record<string, string>>;
    transactions: Array<{
      id: string;
      division: string;
      entry_type: string;
      bucket: string;
      amount: string;
      currency: string;
      reference_id: string;
      notes: string;
      created_at: string;
    }>;
    withdrawals: Array<{
      id: string;
      division: string;
      amount: string;
      currency: string;
      status: string;
      payout_method: string;
      created_at: string;
      processed_at: string | null;
    }>;
    payout_configured: boolean;
  }>(`/v2/account/finances/?division=${encodeURIComponent(division)}`, { method: "GET", token });
}

export function requestUnifiedWithdrawal(
  token: string,
  payload: { division: "UMRAH" | "LEARN" | "REQUESTS"; amount: string; payout_method?: string; idempotency_key?: string }
) {
  return request<any>("/v2/withdrawals/", {
    method: "POST",
    token,
    body: {
      division: payload.division,
      amount: payload.amount,
      payout_method: payload.payout_method || "",
      idempotency_key: payload.idempotency_key || `wd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    },
  });
}

export interface UnifiedAccountSettings {
  personal: {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    phone_number: string;
    preferred_language: string;
    active_workspace_mode: WorkspaceMode;
  };
  customer_profile: {
    country: string;
    city: string;
    preferred_languages: string[];
  };
  memberships: Record<string, string>;
  two_factor: { is_enabled: boolean; is_mandatory: boolean };
  payout_configured: boolean;
}

export function fetchAccountSettings(token: string) {
  return request<UnifiedAccountSettings>("/v2/account/settings/", { method: "GET", token });
}

export function updateAccountSettings(
  token: string,
  payload: {
    personal?: Partial<UnifiedAccountSettings["personal"]>;
    customer_profile?: Partial<UnifiedAccountSettings["customer_profile"]>;
  }
) {
  return request<UnifiedAccountSettings>("/v2/account/settings/", {
    method: "PATCH",
    token,
    body: payload,
  });
}

export function fetchTwoFactorStatus(token: string) {
  return request<{ is_enabled: boolean; verified_at?: string | null }>("/v2/auth/2fa/status/", {
    method: "GET",
    token,
  });
}

export function setupTwoFactor(token: string) {
  return request<{ secret: string; otpauth_uri: string }>("/v2/auth/2fa/setup/", {
    method: "POST",
    token,
  });
}

export function verifyTwoFactor(token: string, code: string) {
  return request<{ is_enabled: boolean; verified_at?: string | null }>("/v2/auth/2fa/verify/", {
    method: "POST",
    token,
    body: { code },
  });
}

export function login(payload: { username_or_email: string; password: string }) {
  return request<AuthResponse>("/auth/login/", { method: "POST", body: payload, skipAuthRedirect: true });
}

export function loginCustomer(payload: { username_or_email: string; password: string }) {
  return request<AuthResponse>("/auth/login/customer/", { method: "POST", body: payload, skipAuthRedirect: true });
}

export function loginProvider(payload: { username_or_email: string; password: string }) {
  return request<AuthResponse>("/auth/login/provider/", { method: "POST", body: payload, skipAuthRedirect: true });
}

export function logout(token: string) {
  return request<{ detail: string }>("/auth/logout/", { method: "POST", token, skipAuthRedirect: true });
}

export function requestPasswordReset(email: string) {
  return request<{ detail: string }>("/auth/password/reset/request/", {
    method: "POST",
    body: { email },
  });
}

export function confirmPasswordReset(payload: { uid: string; token: string; new_password: string }) {
  return request<{ detail: string }>("/auth/password/reset/confirm/", {
    method: "POST",
    body: payload,
  });
}

export function registerCustomer(payload: {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  preferred_languages?: string[];
  country?: string;
  city?: string;
}) {
  return request<AuthResponse>("/auth/register/customer/", { method: "POST", body: payload });
}

export function registerProvider(payload: {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  professional_name: string;
  bio?: string;
  city?: string;
  base_locations?: string[];
  supported_languages?: string[];
  years_experience?: number;
  credentials_summary?: string;
  profile_photo: File;
}) {
  const { profile_photo, ...rest } = payload;
  const formData = new FormData();
  Object.entries(rest).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => formData.append(key, String(item)));
      return;
    }
    formData.append(key, String(value));
  });
  formData.append("profile_photo", profile_photo);
  return request<AuthResponse>("/auth/register/provider/", { method: "POST", formData });
}

export function getMe(token: string) {
  return request<ApiUser>("/auth/me/", { token });
}

export function getMyProviderProfile(token: string) {
  return request<AdminProviderProfile>("/auth/provider/profile/", { token });
}

export async function updateMyProviderProfile(
  token: string,
  payload: Partial<{
    professional_name: string;
    bio: string;
    city: string;
    base_locations: string[];
    supported_languages: string[];
    years_experience: number;
    credentials_summary: string;
    is_accepting_bookings: boolean;
    profile_photo: File | null;
    remove_profile_photo: boolean;
  }>
) {
  const shouldUseFormData = payload.profile_photo instanceof File || payload.remove_profile_photo === true;
  if (!shouldUseFormData) {
    return request<AdminProviderProfile>("/auth/provider/profile/", { method: "PATCH", token, body: payload });
  }

  const jsonPayload: Partial<typeof payload> = {};
  Object.entries(payload).forEach(([key, value]) => {
    if (key === "profile_photo" || key === "remove_profile_photo") {
      return;
    }
    if (value === undefined || value === null || value === "") {
      return;
    }
    (jsonPayload as Record<string, unknown>)[key] = value;
  });

  let latestProfile: AdminProviderProfile | null = null;
  if (Object.keys(jsonPayload).length > 0) {
    latestProfile = await request<AdminProviderProfile>("/auth/provider/profile/", {
      method: "PATCH",
      token,
      body: jsonPayload
    });
  }

  const formData = new FormData();
  if (payload.profile_photo instanceof File) {
    formData.append("profile_photo", payload.profile_photo);
  }
  if (payload.remove_profile_photo === true) {
    formData.append("remove_profile_photo", "true");
  }

  if (!Array.from(formData.keys()).length) {
    return latestProfile as AdminProviderProfile;
  }

  return request<AdminProviderProfile>("/auth/provider/profile/", { method: "PATCH", token, formData });
}

export function listProviders(filters: { language?: string; city?: string; service_type?: ServiceType } = {}) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<ProviderProfile>>(`/marketplace/providers/${query}`);
}

export function getProvider(providerId: number) {
  return request<ProviderProfile>(`/marketplace/providers/${providerId}/`);
}

export function listServices(
  filters: {
    service_type?: ServiceType;
    city_scope?: CityScope;
    language?: string;
    max_price?: number;
    provider?: number;
    mine?: 1;
  } = {},
  token?: string
) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<Service>>(`/marketplace/services/${query}`, { token });
}

export function getService(serviceId: number) {
  return request<Service>(`/marketplace/services/${serviceId}/`);
}

export function createBooking(
  token: string,
  payload: {
    service: number;
    availability_slot?: number;
    requested_language?: string;
    travel_date?: string;
    ziyarah_place?: string;
    notes?: string;
    umrah_badal_reason?: "SICK" | "ELDERLY" | "DECEASED";
    umrah_badal_for_name?: string;
    umrah_badal_paid_by_name?: string;
    umrah_badal_relationship?:
      | "MOTHER"
      | "FATHER"
      | "HUSBAND"
      | "WIFE"
      | "SON"
      | "DAUGHTER"
      | "BROTHER"
      | "SISTER"
      | "GRANDFATHER"
      | "GRANDMOTHER"
      | "UNCLE"
      | "AUNT"
      | "OTHER";
  }
) {
  return request<Booking>("/bookings/", { method: "POST", token, body: payload });
}

export function listMyBookings(token: string) {
  return request<PaginatedResponse<Booking>>("/bookings/", { token });
}

export function getBooking(token: string, bookingId: number) {
  return request<Booking>(`/bookings/${bookingId}/`, { token });
}

export function listBookingEvents(token: string, bookingId: number) {
  return request<BookingStatusEvent[]>(`/bookings/${bookingId}/events/`, { token });
}

export function listBookingPaymentEvents(token: string, bookingId: number) {
  return request<PaymentWebhookEvent[]>(`/bookings/${bookingId}/payment-events/`, { token });
}

export function cancelBooking(token: string, bookingId: number, reason?: string) {
  return request<Booking>(`/bookings/${bookingId}/cancel/`, {
    method: "POST",
    token,
    body: { reason: reason ?? "" }
  });
}

export function updateBookingStatus(token: string, bookingId: number, status: string, note?: string) {
  return request<Booking>(`/bookings/${bookingId}/update_status/`, {
    method: "POST",
    token,
    body: { status, note: note ?? "" }
  });
}

export function confirmBookingCompletion(token: string, bookingId: number) {
  return request<Booking>(`/bookings/${bookingId}/confirm_completion/`, {
    method: "POST",
    token,
    body: {},
  });
}

export function uploadUmrahBadalEvidence(
  token: string,
  bookingId: number,
  payload: {
    evidence_type: "MIQAT" | "TAWAF" | "SAYII" | "CUTTING_HAIR";
    video: File;
    note?: string;
  }
) {
  const formData = new FormData();
  formData.append("evidence_type", payload.evidence_type);
  formData.append("video_upload", payload.video);
  if (payload.note) {
    formData.append("note", payload.note);
  }
  return request<{
    evidence: BookingUmrahBadalEvidence;
    evidence_complete: boolean;
    required_types: string[];
  }>(`/bookings/${bookingId}/upload_umrah_badal_evidence/`, {
    method: "POST",
    token,
    formData,
  });
}

export function presignUmrahBadalEvidenceUpload(
  token: string,
  bookingId: number,
  payload: {
    evidence_type: "MIQAT" | "TAWAF" | "SAYII" | "CUTTING_HAIR";
    filename: string;
    content_type: string;
    size_bytes: number;
  }
) {
  return request<{
    direct_upload_enabled: boolean;
    upload_url?: string;
    key?: string;
    expires_in_seconds?: number;
  }>(`/bookings/${bookingId}/umrah_badal_evidence_presign/`, {
    method: "POST",
    token,
    body: payload,
  });
}

export function registerUmrahBadalEvidenceUpload(
  token: string,
  bookingId: number,
  payload: {
    evidence_type: "MIQAT" | "TAWAF" | "SAYII" | "CUTTING_HAIR";
    key: string;
    note?: string;
  }
) {
  return request<{
    evidence: BookingUmrahBadalEvidence;
    evidence_complete: boolean;
    required_types: string[];
  }>(`/bookings/${bookingId}/umrah_badal_evidence_register/`, {
    method: "POST",
    token,
    body: payload,
  });
}

export function getUmrahBadalEvidenceDownloadUrl(token: string, bookingId: number, evidenceId: number) {
  return request<{ download_url: string; expires_in_seconds: number }>(
    `/bookings/${bookingId}/umrah_badal_evidence_download_url/?evidence_id=${evidenceId}`,
    { token }
  );
}

export function confirmUmrahBadalDownload(token: string, bookingId: number) {
  return request<{
    booking_id: number;
    customer_download_confirmed: boolean;
    has_open_dispute: boolean;
    videos_deleted_count: number;
    videos_preserved_for_dispute: boolean;
  }>(`/bookings/${bookingId}/confirm_umrah_badal_download/`, {
    method: "POST",
    token,
  });
}

export function createService(
  token: string,
  payload: {
    service_type: ServiceType;
    title: string;
    description: string;
    city_scope: CityScope;
    ziyarah_places?: string[];
    languages: string[];
    price_amount: number;
    currency?: string;
    duration_hours?: number;
    is_active?: boolean;
  }
) {
  return request<Service>("/marketplace/services/", {
    method: "POST",
    token,
    body: {
      currency: "USD",
      duration_hours: 2,
      is_active: true,
      ...payload
    }
  });
}

export function updateService(
  token: string,
  serviceId: number,
  payload: Partial<{
    service_type: ServiceType;
    title: string;
    description: string;
    city_scope: CityScope;
    ziyarah_places: string[];
    languages: string[];
    price_amount: number;
    currency: string;
    duration_hours: number;
    is_active: boolean;
  }>
) {
  return request<Service>(`/marketplace/services/${serviceId}/`, { method: "PATCH", token, body: payload });
}

export function deleteService(token: string, serviceId: number) {
  return request<void>(`/marketplace/services/${serviceId}/`, { method: "DELETE", token });
}

export function listAvailability(
  filters: {
    provider?: number;
    service_type?: ServiceType;
    city_scope?: CityScope;
    language?: string;
    date_from?: string;
    date_to?: string;
    available?: 1;
    mine?: 1;
  } = {},
  token?: string
) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<ProviderAvailability>>(`/marketplace/availability/${query}`, { token });
}

export function createAvailability(
  token: string,
  payload: {
    service_type: ServiceType;
    city_scope: CityScope;
    languages?: string[];
    start_at: string;
    end_at: string;
    is_available?: boolean;
  }
) {
  return request<ProviderAvailability>("/marketplace/availability/", {
    method: "POST",
    token,
    body: {
      languages: [],
      is_available: true,
      ...payload,
    },
  });
}

export function updateAvailability(
  token: string,
  availabilityId: number,
  payload: Partial<{
    service_type: ServiceType;
    city_scope: CityScope;
    languages: string[];
    start_at: string;
    end_at: string;
    is_available: boolean;
  }>
) {
  return request<ProviderAvailability>(`/marketplace/availability/${availabilityId}/`, {
    method: "PATCH",
    token,
    body: payload,
  });
}

export function deleteAvailability(token: string, availabilityId: number) {
  return request<void>(`/marketplace/availability/${availabilityId}/`, { method: "DELETE", token });
}

export function listReviews(filters: { provider?: number; service?: number; booking?: number } = {}) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<Review>>(`/marketplace/reviews/${query}`);
}

export function createReview(
  token: string,
  payload: { booking: number; service: number; rating: number; comment?: string; is_public?: boolean }
) {
  return request<Review>("/marketplace/reviews/", {
    method: "POST",
    token,
    body: {
      is_public: true,
      comment: "",
      ...payload
    }
  });
}

export function listThreads(token: string) {
  return request<PaginatedResponse<BookingThread>>("/messaging/threads/", { token });
}

export function createThread(token: string, booking: number) {
  return request<BookingThread>("/messaging/threads/", { method: "POST", token, body: { booking } });
}

export function getThread(token: string, threadId: number) {
  return request<BookingThread>(`/messaging/threads/${threadId}/`, { token });
}

export function listMessages(token: string, thread?: number) {
  const query = toQueryString({ thread });
  return request<PaginatedResponse<ChatMessage>>(`/messaging/messages/${query}`, { token });
}

export function sendMessage(token: string, payload: { thread: number; body: string }) {
  return request<ChatMessage>("/messaging/messages/", { method: "POST", token, body: payload });
}

export function markMessageRead(token: string, messageId: number) {
  return request<ChatMessage>(`/messaging/messages/${messageId}/mark_read/`, { method: "POST", token });
}

export function markThreadMessagesRead(token: string, thread: number) {
  return request<{ updated: number }>("/messaging/messages/mark-thread-read/", {
    method: "POST",
    token,
    body: { thread }
  });
}

export function listDisputes(token: string) {
  return request<PaginatedResponse<Dispute>>("/disputes/", { token });
}

export function getDispute(token: string, disputeId: number) {
  return request<Dispute>(`/disputes/${disputeId}/`, { token });
}

export function createDispute(
  token: string,
  payload: { booking: number; requested_resolution: "REFUND" | "RELEASE" | "PARTIAL" | "OTHER"; reason: string }
) {
  return request<Dispute>("/disputes/", { method: "POST", token, body: payload });
}

export function addDisputeEvidence(token: string, disputeId: number, payload: { file_url: string; note?: string }) {
  return request<DisputeEvidence>(`/disputes/${disputeId}/add_evidence/`, {
    method: "POST",
    token,
    body: payload
  });
}

export function addDisputeEvidenceUpload(
  token: string,
  disputeId: number,
  payload: { file: File; note?: string }
) {
  const formData = new FormData();
  formData.append("file_upload", payload.file);
  if (payload.note) {
    formData.append("note", payload.note);
  }
  return request<DisputeEvidence>(`/disputes/${disputeId}/add_evidence/`, {
    method: "POST",
    token,
    formData,
  });
}

export function simulatePaymentSucceeded(bookingId: number, paymentReference?: string) {
  return request<{ detail: string; booking_found: boolean }>("/bookings/webhook/", {
    method: "POST",
    body: {
      event_type: "PAYMENT_SUCCEEDED",
      booking_id: bookingId,
      payment_reference: paymentReference ?? `demo-${bookingId}-${Date.now()}`,
      payload: {
        source: "frontend-demo"
      }
    }
  });
}

export function initializeStripePayment(
  token: string,
  bookingId: number,
  payload: {
    payment_method: PaymentMethod;
    callback_url?: string;
  }
) {
  return request<StripeInitializeResponse>(`/bookings/${bookingId}/stripe_initialize/`, {
    method: "POST",
    token,
    body: payload,
  });
}

export function verifyStripePayment(
  token: string,
  bookingId: number,
  payload: {
    checkout_session_id?: string;
    order_tracking_id?: string;
    merchant_reference?: string;
    booking_reference?: string;
  } = {}
) {
  return request<StripeVerifyResponse>(`/bookings/${bookingId}/stripe_verify/`, {
    method: "POST",
    token,
    body: payload,
  });
}

export function releaseEscrow(token: string, bookingId: number) {
  return request<Booking>(`/bookings/${bookingId}/release_escrow/`, { method: "POST", token });
}

export function adminRefundBooking(token: string, bookingId: number) {
  return request<Booking>(`/bookings/${bookingId}/admin_refund/`, { method: "POST", token });
}

export function listAdminProviders(token: string, status?: string) {
  const query = toQueryString({ status });
  return request<PaginatedResponse<AdminProviderProfile>>(`/auth/admin/providers/${query}`, { token });
}

export function approveAdminProvider(token: string, providerId: number) {
  return request<AdminProviderProfile>(`/auth/admin/providers/${providerId}/approve/`, { method: "POST", token });
}

export function rejectAdminProvider(token: string, providerId: number, reason?: string) {
  return request<AdminProviderProfile>(`/auth/admin/providers/${providerId}/reject/`, {
    method: "POST",
    token,
    body: { reason: reason ?? "" },
  });
}

export function banAdminProvider(token: string, providerId: number) {
  return request<{ detail: string }>(`/auth/admin/providers/${providerId}/ban_user/`, { method: "POST", token });
}

export function listAdminUsers(token: string, filters: { role?: UserRole; banned?: 0 | 1 } = {}) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<ApiUser>>(`/auth/admin/users/${query}`, { token });
}

export function getMyPayoutProfile(token: string) {
  return request<ProviderPayoutProfile>("/payouts/profile/", { token });
}

export function upsertMyPayoutProfile(
  token: string,
  payload: Partial<{
    method: "SAUDI_BANK" | "MPESA" | "USDT";
    bank_account_name: string;
    bank_name: string;
    saudi_iban: string;
    mpesa_full_name: string;
    mpesa_phone: string;
    usdt_network: "TRC20" | "ERC20";
    usdt_wallet_address: string;
  }>
) {
  return request<ProviderPayoutProfile>("/payouts/profile/", {
    method: "PATCH",
    token,
    body: payload,
  });
}

export function listPayoutLedger(
  token: string,
  filters: {
    status?: "PENDING" | "APPROVED" | "PAID" | "FAILED";
    provider?: number;
  } = {}
) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<PayoutLedger>>(`/payouts/ledger/${query}`, { token });
}

export function approvePayout(token: string, payoutId: number, admin_note?: string) {
  return request<PayoutLedger>(`/payouts/ledger/${payoutId}/approve/`, {
    method: "POST",
    token,
    body: { admin_note: admin_note ?? "" },
  });
}

export function markPayoutPaid(token: string, payoutId: number, admin_note?: string) {
  return request<PayoutLedger>(`/payouts/ledger/${payoutId}/mark_paid/`, {
    method: "POST",
    token,
    body: { admin_note: admin_note ?? "" },
  });
}

export function markPayoutFailed(token: string, payoutId: number, admin_note?: string) {
  return request<PayoutLedger>(`/payouts/ledger/${payoutId}/mark_failed/`, {
    method: "POST",
    token,
    body: { admin_note: admin_note ?? "" },
  });
}

export function syncPayoutsFromBookings(token: string, booking_ids: number[]) {
  return request<{ detail: string; synced: number }>("/payouts/ledger/sync_from_bookings/", {
    method: "POST",
    token,
    body: { booking_ids },
  });
}

export function banAdminUser(token: string, userId: number) {
  return request<ApiUser>(`/auth/admin/users/${userId}/ban/`, { method: "POST", token });
}

export function unbanAdminUser(token: string, userId: number) {
  return request<ApiUser>(`/auth/admin/users/${userId}/unban/`, { method: "POST", token });
}

export function moveDisputeToReview(token: string, disputeId: number) {
  return request<Dispute>(`/disputes/${disputeId}/move_to_review/`, { method: "POST", token });
}

export function decideDispute(
  token: string,
  disputeId: number,
  payload: {
    decision:
      | "APPROVE_REFUND"
      | "APPROVE_RELEASE"
      | "PARTIAL_REMEDY"
      | "REJECT_CLAIM";
    note?: string;
  }
) {
  return request<Dispute>(`/disputes/${disputeId}/admin_decision/`, {
    method: "POST",
    token,
    body: payload,
  });
}

export function listNotifications(token: string, filters: { unread?: 1 } = {}) {
  const query = toQueryString(filters);
  return request<PaginatedResponse<NotificationItem>>(`/notifications/${query}`, { token });
}

export function markNotificationRead(token: string, notificationId: number) {
  return request<NotificationItem>(`/notifications/${notificationId}/mark_read/`, { method: "POST", token });
}

export function markAllNotificationsRead(token: string) {
  return request<{ detail: string; updated: number }>("/notifications/mark_all_read/", {
    method: "POST",
    token,
  });
}

export function uploadPrivateDocument(
  token: string,
  payload: { division: string; category: string; file: File }
) {
  const formData = new FormData();
  formData.append("division", payload.division);
  formData.append("category", payload.category);
  formData.append("file", payload.file);
  return request<{ id: string | number; original_filename?: string; category?: string }>(
    "/v2/documents/",
    {
      method: "POST",
      token,
      formData,
    }
  );
}

export function healthCheck() {
  return request<{ status: string; service?: string }>("/health/");
}
