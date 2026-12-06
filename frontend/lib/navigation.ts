"use client";

import { useEffect } from "react";
import { isSafeInternalPath } from "@/lib/auth-client";

export { isSafeInternalPath };

/**
 * Resolve a safe internal return path from query parameters (`returnTo`, `from`, `next`).
 * Priority:
 *  1. Valid originating page (`returnTo` / `from` / `next`), avoiding self-loops.
 *  2. Valid parent workspace or workflow destination (`parentFallback`).
 *  3. Canonical division or account page (`divisionFallback`).
 */
export function resolveReturnPath(
  searchParams: Pick<URLSearchParams, "get"> | null | undefined,
  parentFallback: string,
  divisionFallback?: string,
  currentPathname?: string | null
): string {
  const candidates = [
    searchParams?.get("returnTo"),
    searchParams?.get("from"),
    searchParams?.get("next"),
  ];

  for (const candidate of candidates) {
    if (isSafeInternalPath(candidate)) {
      const candidateBase = candidate.split("?")[0];
      if (!currentPathname || candidateBase !== currentPathname) {
        return candidate;
      }
    }
  }

  if (isSafeInternalPath(parentFallback) && (!currentPathname || parentFallback.split("?")[0] !== currentPathname)) {
    return parentFallback;
  }

  if (divisionFallback && isSafeInternalPath(divisionFallback)) {
    return divisionFallback;
  }

  return "/";
}

/**
 * Append a validated `returnTo` parameter to an internal link.
 */
export function withReturnTo(href: string, returnTo: string | null | undefined): string {
  if (!isSafeInternalPath(returnTo)) {
    return href;
  }
  const [pathPart, hashPart] = href.split("#");
  if (pathPart.includes("returnTo=") || pathPart.includes("from=")) {
    return href;
  }
  const sep = pathPart.includes("?") ? "&" : "?";
  const next = `${pathPart}${sep}returnTo=${encodeURIComponent(returnTo)}`;
  return hashPart ? `${next}#${hashPart}` : next;
}

/**
 * Build a safe internal path string from pathname + searchParams.
 */
export function buildCurrentPath(
  pathname: string | null | undefined,
  searchParams?: Pick<URLSearchParams, "toString"> | null
): string {
  const base = pathname && pathname.startsWith("/") ? pathname : "/";
  const qs = searchParams?.toString();
  const full = qs ? `${base}?${qs}` : base;
  return isSafeInternalPath(full) ? full : "/";
}

/**
 * Warn before leaving a page with unsaved form changes (`beforeunload`).
 * Does nothing when `isDirty` is false.
 */
export function useUnsavedChangesWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);
}
