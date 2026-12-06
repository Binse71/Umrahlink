import type { ApiUser, AuthResponse } from "@/lib/api";

const TOKEN_KEY = "umrah_link_token";
const USER_KEY = "umrah_link_user";

export function saveAuth(payload: AuthResponse, rememberMe = true) {
  if (typeof window === "undefined") {
    return;
  }

  clearAuth();
  const storage = rememberMe ? window.localStorage : window.sessionStorage;
  storage.setItem(TOKEN_KEY, payload.token);
  storage.setItem(USER_KEY, JSON.stringify(payload.user));
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(TOKEN_KEY) || window.sessionStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): ApiUser | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(USER_KEY) || window.sessionStorage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as ApiUser;
  } catch {
    return null;
  }
}

export function clearAuth() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

export function setStoredUser(user: ApiUser) {
  if (typeof window === "undefined") {
    return;
  }

  if (window.sessionStorage.getItem(TOKEN_KEY)) {
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    return;
  }
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

const AUTH_LOOP_PREFIXES = ["/signin", "/signup", "/auth", "/password"];

export function isSafeInternalPath(rawPath: string | null | undefined): rawPath is string {
  if (!rawPath) return false;
  if (!rawPath.startsWith("/") || rawPath.startsWith("//") || rawPath.includes("\\")) {
    return false;
  }
  const lower = rawPath.toLowerCase();
  return !AUTH_LOOP_PREFIXES.some((prefix) => lower === prefix || lower.startsWith(`${prefix}/`) || lower.startsWith(`${prefix}?`));
}

export function buildSignInUrl(nextPath?: string | null): string {
  const candidate =
    nextPath !== undefined
      ? nextPath
      : typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : null;
  if (isSafeInternalPath(candidate)) {
    return `/signin?next=${encodeURIComponent(candidate)}`;
  }
  return "/signin";
}
