/**
 * Verifies cross-domain attribution handoff helpers used when visitors move
 * from `getvom.com` to `app.getvom.com` signup. Run with `pnpm test`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { decorateAppSignupUrl, extractAttribution, mergeFirstTouchAttribution } from "./handoff.ts";
import { site } from "../seo/site.ts";

test("extractAttribution reads UTMs and ad click IDs while skipping empty values", () => {
  const params = new URLSearchParams(
    "?utm_source=google&utm_medium=cpc&utm_campaign=zatca&gclid=abc123&fbclid=&unknown=ignored",
  );
  assert.deepEqual(extractAttribution(params), {
    utm_source: "google",
    utm_medium: "cpc",
    utm_campaign: "zatca",
    gclid: "abc123",
  });
});

test("mergeFirstTouchAttribution preserves first-touch values and fills missing keys", () => {
  const stored = { utm_source: "google", gclid: "first_gclid" };
  const incoming = { utm_source: "meta", utm_campaign: "spring", fbclid: "fb_1" };
  assert.deepEqual(mergeFirstTouchAttribution(stored, incoming), {
    utm_source: "google",
    gclid: "first_gclid",
    utm_campaign: "spring",
    fbclid: "fb_1",
  });
});

test("decorateAppSignupUrl appends attribution, plan package, and entry_location to app signup URLs", () => {
  const decorated = decorateAppSignupUrl(
    site.signup.ar,
    { utm_source: "google", utm_campaign: "zatca", gclid: "g123" },
    { plan: "flex", entryLocation: "pricing" },
  );
  const parsed = new URL(decorated);
  assert.equal(parsed.origin, "https://app.getvom.com");
  assert.equal(parsed.pathname, "/ar/company-register-show");
  assert.equal(parsed.searchParams.get("utm_source"), "google");
  assert.equal(parsed.searchParams.get("utm_campaign"), "zatca");
  assert.equal(parsed.searchParams.get("gclid"), "g123");
  assert.equal(parsed.searchParams.get("package"), "flex");
  assert.equal(parsed.searchParams.get("entry_location"), "pricing");
});

test("decorateAppSignupUrl preserves explicit query params on signup URL and leaves non-signup URLs untouched", () => {
  const withExisting = decorateAppSignupUrl(
    `${site.signup.en}?utm_source=newsletter&package=pro`,
    { utm_source: "google", utm_medium: "cpc" },
    { plan: "flex", entryLocation: "hero" },
  );
  const parsed = new URL(withExisting);
  assert.equal(parsed.searchParams.get("utm_source"), "newsletter");
  assert.equal(parsed.searchParams.get("utm_medium"), "cpc");
  assert.equal(parsed.searchParams.get("package"), "pro");
  assert.equal(parsed.searchParams.get("entry_location"), "hero");

  assert.equal(decorateAppSignupUrl("https://app.getvom.com/ar/company-login-show", { utm_source: "google" }), "https://app.getvom.com/ar/company-login-show");
  assert.equal(decorateAppSignupUrl("/ar/pricing/", { utm_source: "google" }), "/ar/pricing/");
});
