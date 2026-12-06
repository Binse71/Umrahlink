const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

function authHeaders(token: string, isJson = true): HeadersInit {
  const h: Record<string, string> = { Authorization: `Token ${token}` };
  if (isJson) h["Content-Type"] = "application/json";
  return h;
}

async function parseOrThrow(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.detail || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchRequestCategories() {
  const res = await fetch(`${API_BASE}/v2/requests/categories/`, { cache: "no-store" });
  return parseOrThrow(res);
}

export async function fetchRequestServices(params: Record<string, string> = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.set(k, v);
  });
  const res = await fetch(`${API_BASE}/v2/requests/services/${qs.toString() ? `?${qs}` : ""}`, { cache: "no-store" });
  return parseOrThrow(res);
}

export async function fetchRequestServiceDetail(id: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/services/${id}/`, { cache: "no-store" });
  return parseOrThrow(res);
}

export async function fetchPublicProviderDetail(id: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/providers/${id}/`, { cache: "no-store" });
  return parseOrThrow(res);
}

export async function createDirectRequestOrder(
  token: string,
  payload: { service_id: number; package_id?: number; requirements?: string; is_onsite_saudi?: boolean }
) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchCustomerRequestOrders(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function fetchRequestOrderDetail(token: string, id: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${id}/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function initiateRequestOrderCheckout(token: string, orderId: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/checkout/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function approveRequestOrder(token: string, orderId: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/approve/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function requestOrderRevision(token: string, orderId: number | string, reason: string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/revision/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res);
}

export async function fetchOrderMessages(token: string, orderId: number | string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/messages/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function sendOrderMessage(token: string, orderId: number | string, body: string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/messages/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ body }),
  });
  return parseOrThrow(res);
}

export async function fetchProviderRequestsOrders(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/orders/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function respondProviderOrder(token: string, orderId: number, accept: boolean) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/orders/${orderId}/respond/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ accept }),
  });
  return parseOrThrow(res);
}

export async function deliverProviderOrder(token: string, orderId: number, summary: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/orders/${orderId}/deliver/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ summary }),
  });
  return parseOrThrow(res);
}

export async function fetchProviderRequestsProfile(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/profile/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function saveProviderRequestsProfile(token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/profile/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchProviderRequestsServices(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/services/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function createProviderRequestsService(token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/services/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function createProviderRequestsPackage(token: string, serviceId: number, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/services/${serviceId}/packages/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function fetchProviderQuotations(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/quotations/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function sendProviderQuotationOffer(token: string, quotationId: number, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/quotations/${quotationId}/offer/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function requestOrderIntervention(token: string, orderId: number, reason: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/orders/${orderId}/intervention/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ reason }),
  });
  return parseOrThrow(res);
}

export async function fetchProviderRequestsWithdrawals(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/withdrawals/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function requestProviderRequestsWithdrawal(token: string, amountUsd: string) {
  const res = await fetch(`${API_BASE}/v2/requests/provider/withdrawals/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ amount_usd: amountUsd }),
  });
  return parseOrThrow(res);
}

export async function fetchCustomerQuotations(token: string) {
  const res = await fetch(`${API_BASE}/v2/requests/quotations/`, {
    headers: authHeaders(token, false),
    cache: "no-store",
  });
  return parseOrThrow(res);
}

export async function submitQuotationRequest(token: string, payload: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}/v2/requests/quotations/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseOrThrow(res);
}

export async function acceptQuotationOffer(token: string, offerId: number) {
  const res = await fetch(`${API_BASE}/v2/requests/quotations/offers/${offerId}/accept/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function createOrderMilestone(token: string, orderId: number | string, title: string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/milestones/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ title }),
  });
  return parseOrThrow(res);
}

export async function toggleOrderMilestone(token: string, orderId: number | string, milestoneId: number) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/milestones/${milestoneId}/toggle/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({}),
  });
  return parseOrThrow(res);
}

export async function submitOrderReview(token: string, orderId: number | string, rating: number, comment: string) {
  const res = await fetch(`${API_BASE}/v2/requests/orders/${orderId}/review/`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify({ rating, comment }),
  });
  return parseOrThrow(res);
}
