import type { MetadataRoute } from "next";

import { SITEMAP_PAGES, absoluteCanonical } from "@/lib/seo";

export const revalidate = 3600;

type Listing = Record<string, unknown>;

function apiBase(): string {
  const fromEnv = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
  return fromEnv || "https://api.linkumrah.com/api";
}

function numericId(value: unknown): string | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return String(value);
  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) return value;
  return null;
}

function asListings(payload: unknown): Listing[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is Listing => Boolean(item) && typeof item === "object");
  }
  if (payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)) {
    return (payload as { results: unknown[] }).results.filter(
      (item): item is Listing => Boolean(item) && typeof item === "object"
    );
  }
  return [];
}

function hasNextPage(payload: unknown): boolean {
  return Boolean(payload && typeof payload === "object" && (payload as { next?: unknown }).next);
}

async function fetchListings(path: string): Promise<Listing[]> {
  const all: Listing[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const separator = path.includes("?") ? "&" : "?";
    const response = await fetch(`${apiBase()}${path}${separator}page=${page}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) break;
    const payload: unknown = await response.json();
    const batch = asListings(payload);
    if (batch.length === 0) break;
    all.push(...batch);
    if (!hasNextPage(payload)) break;
  }
  return all;
}

async function safeListings(path: string): Promise<Listing[]> {
  try {
    return await fetchListings(path);
  } catch {
    return [];
  }
}

function addPath(paths: Set<string>, path: string) {
  paths.add(absoluteCanonical(path));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const urls = new Set<string>();
  const entries: MetadataRoute.Sitemap = SITEMAP_PAGES.map((page) => {
    const url = absoluteCanonical(page.path);
    urls.add(url);
    return {
      url,
      lastModified,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    };
  });

  const [services, providers, teachers, requestServices] = await Promise.all([
    safeListings("/marketplace/services/"),
    safeListings("/marketplace/providers/"),
    safeListings("/v2/learn/teachers/"),
    safeListings("/v2/requests/services/"),
  ]);

  for (const service of services) {
    const id = numericId(service.id);
    if (id) addPath(urls, `/services/${id}`);
    const providerId = numericId(service.provider);
    if (providerId) addPath(urls, `/providers/${providerId}`);
  }
  for (const provider of providers) {
    const id = numericId(provider.id);
    if (id) addPath(urls, `/providers/${id}`);
  }
  for (const teacher of teachers) {
    const id = numericId(teacher.id);
    if (id) addPath(urls, `/learn/teachers/${id}`);
  }
  for (const service of requestServices) {
    const id = numericId(service.id);
    if (id) addPath(urls, `/requests/services/${id}`);
    const providerId = numericId(service.provider_id);
    if (providerId) addPath(urls, `/requests/providers/${providerId}`);
  }

  for (const url of urls) {
    if (entries.some((entry) => entry.url === url)) continue;
    entries.push({
      url,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  return entries;
}
