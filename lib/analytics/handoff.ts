import { site } from "../seo/site.ts";

/**
 * Attribution query keys preserved across internal `getvom.com` navigation
 * and handed off to `app.getvom.com` during signup.
 */
export const HANDOFF_ATTRIBUTION_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "ttclid",
  "sccid",
  "msclkid",
  "li_fat_id",
  "ref",
] as const;

const STORAGE_KEY = "vom_first_touch_attribution";
const FIRST_URL_KEY = "user_first_url";
const APP_HOST = new URL(site.appUrl).hostname.toLowerCase();

export function extractAttribution(searchParams: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of HANDOFF_ATTRIBUTION_KEYS) {
    const raw = searchParams.get(key)?.trim();
    if (raw) {
      result[key] = raw.slice(0, 200);
    }
  }
  return result;
}

export function mergeFirstTouchAttribution(
  stored: Record<string, string>,
  incoming: Record<string, string>,
): Record<string, string> {
  const merged: Record<string, string> = { ...stored };
  for (const [key, value] of Object.entries(incoming)) {
    if (!merged[key] && value) {
      merged[key] = value;
    }
  }
  return merged;
}

export function decorateAppSignupUrl(
  href: string,
  attribution: Record<string, string>,
  extra?: { plan?: string; entryLocation?: string },
): string {
  let url: URL;
  try {
    url = new URL(href, site.url);
  } catch {
    return href;
  }

  if (url.hostname.toLowerCase() !== APP_HOST || !url.pathname.includes("company-register-show")) {
    return href;
  }

  for (const key of HANDOFF_ATTRIBUTION_KEYS) {
    const value = attribution[key];
    if (value && !url.searchParams.has(key)) {
      url.searchParams.set(key, value);
    }
  }

  const plan = extra?.plan?.trim();
  if (plan && !url.searchParams.has("package")) {
    url.searchParams.set("package", plan.slice(0, 64));
  }

  const entryLocation = extra?.entryLocation?.trim();
  if (entryLocation && !url.searchParams.has("entry_location")) {
    url.searchParams.set("entry_location", entryLocation.slice(0, 80));
  }

  return url.toString();
}

function readJsonStorage(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function writeCrossSubdomainCookie(name: string, value: string): void {
  try {
    const host = window.location.hostname.toLowerCase();
    const domainAttr = host === "getvom.com" || host.endsWith(".getvom.com") ? "; domain=.getvom.com" : "";
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=2592000; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {
    // Ignore cookie errors in restricted contexts.
  }
}

function hasCookie(name: string): boolean {
  try {
    return document.cookie.split(";").some((entry) => entry.trim().startsWith(`${name}=`));
  } catch {
    return false;
  }
}

export function captureFirstTouchAttribution(): Record<string, string> {
  if (typeof window === "undefined") return {};

  const currentUrl = window.location.href.slice(0, 500);
  const incoming = extractAttribution(new URLSearchParams(window.location.search));
  const stored = readJsonStorage();
  const merged = mergeFirstTouchAttribution(stored, incoming);

  if (!merged[FIRST_URL_KEY] && currentUrl) {
    merged[FIRST_URL_KEY] = currentUrl;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota / private mode failures.
  }

  if (merged[FIRST_URL_KEY] && !hasCookie(FIRST_URL_KEY)) {
    writeCrossSubdomainCookie(FIRST_URL_KEY, merged[FIRST_URL_KEY]);
  }

  return merged;
}

export function readStoredAttribution(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const stored = readJsonStorage();
  const current = extractAttribution(new URLSearchParams(window.location.search));
  return mergeFirstTouchAttribution(current, stored);
}
