"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Turnstile } from "@/components/forms/Turnstile";
import { startedPostHog, withPostHog } from "@/lib/analytics/client";
import { readStoredAttribution } from "@/lib/analytics/handoff";
import { track } from "@/lib/analytics/track";
import { ACCOUNTING_OUTREACH_FORM as FORM, activities, gtmLeadEvent } from "@/lib/leads/accounting-outreach-2027";
import { attributionKeys } from "@/lib/leads/attribution";
import { normaliseSaudiMobile } from "@/lib/leads/phone";
import { submitLead } from "@/lib/leads/submit-lead";

interface Copy {
  heading: string;
  intro: string;
  name: string;
  namePlaceholder: string;
  phone: string;
  phonePlaceholder: string;
  activity: string;
  activityChoose: string;
  company: string;
  optional: string;
  companyPlaceholder: string;
  email: string;
  emailPlaceholder: string;
  consent: string;
  terms: string;
  submit: string;
  sending: string;
  errors: { fields: string; email: string; consent: string; failed: string };
  success: { heading: string; body: string; another: string };
}

const locale = "ar";
const about = { form: FORM, locale } as const;
/** How long a submit waits for the Turnstile token before posting anyway (the server then says why). */
const TOKEN_WAIT = 10_000;
/** The fields whose filling is counted, by name; what is typed in them never leaves the form except as the lead itself. */
const FIELDS = ["name", "phone", "sector", "company", "email"] as const;
/** The browser's check of a typed email, as on the site's other lead forms; the server checks it again. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The page's address never changes while the form is open; on the server there is none. */
const noChange = () => () => {};
const readLocation = () => `${window.location.pathname}${window.location.search}`;

/**
 * The campaign page's demo request form, as the owner's design draws it: full
 * name, Saudi mobile and kind of business are required, the company name and
 * the email (owner, 2026-12-21) are optional, and the visitor must agree to the
 * terms and to being contacted. One message under the fields says what is wrong. It posts through `submitLead` to
 * the leads table as `2027-accounting-outreach`, with the campaign tags from the
 * page's address. Once saved, the form gives way to a thank-you note, Google Tag
 * Manager hears `generate_lead`, and "send another" brings the form back.
 *
 * The design's hidden "Website" field is kept as a trap: a program that fills it
 * gets the thank-you note and nothing is saved. Turnstile checks the rest,
 * showing nothing unless it has doubts.
 *
 * PostHog hears every step, because this page exists for its leads: the form
 * started, each field completed (its name, never its value), consent changed,
 * submit pressed, validation failed (which fields), submit failed (why),
 * submitted, sent again, and abandoned (started but not sent when the visitor
 * leaves, with the fields that were filled). Once a lead is saved, the visitor
 * is identified by mobile number, as on the site's other lead forms.
 */
export function OutreachForm({ copy, termsUrl }: { copy: Copy; termsUrl: string }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** A new Turnstile widget, and so a new token, after each answer from the server: a token is good once. */
  const [round, setRound] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const token = useRef<string | null>(null);
  const waiters = useRef<((token: string | null) => void)[]>([]);
  const started = useRef<number | null>(null);
  const completed = useRef(new Set<string>());
  const delivered = useRef(false);
  const focusName = useRef(false);

  // Where the visitor landed and from which ad: read in the browser only, so the page stays static.
  const location = useSyncExternalStore(noChange, readLocation, () => null);
  const context = useMemo(() => {
    if (!location) return null;
    const url = new URL(location, "https://getvom.com");
    const stored = readStoredAttribution();
    const attribution = attributionKeys.flatMap((key): [string, string][] => {
      const value = url.searchParams.get(key) ?? stored[key];
      return value ? [[key, value.slice(0, 200)]] : [];
    });
    return { path: url.pathname, attribution };
  }, [location]);

  // A visitor who began the form and leaves without sending it: the fields they had filled say where it lost them.
  useEffect(() => {
    const onLeave = () => {
      if (started.current === null || delivered.current || !form.current) return;
      const data = new FormData(form.current);
      const fields = [...FIELDS.filter((field) => String(data.get(field) ?? "").trim()), ...(data.get("consent") ? ["consent"] : [])];
      const seconds = Math.round((Date.now() - started.current) / 1000);
      delivered.current = true;
      withPostHog((posthog) => posthog.capture("lead_form_abandoned", { ...about, fields, seconds }, { transport: "sendBeacon" }));
    };
    window.addEventListener("pagehide", onLeave);
    return () => window.removeEventListener("pagehide", onLeave);
  }, []);

  useEffect(() => {
    if (sent || !focusName.current) return;
    focusName.current = false;
    form.current?.querySelector<HTMLInputElement>('[name="name"]')?.focus();
  }, [sent]);

  const onToken = (value: string | null) => {
    token.current = value;
    if (!value) return;
    for (const resolve of waiters.current) resolve(value);
    waiters.current = [];
  };
  // Without a site key no widget renders, so there is no token to wait for; the server then refuses the lead and says why.
  const tokenReady = () =>
    token.current || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
      ? Promise.resolve(token.current)
      : new Promise<string | null>((resolve) => {
          waiters.current.push(resolve);
          window.setTimeout(() => resolve(token.current), TOKEN_WAIT);
        });
  const newToken = () => {
    token.current = null;
    setRound((value) => value + 1);
  };

  const complete = (field: string, value: string) => {
    if (!value.trim() || completed.current.has(field)) return;
    completed.current.add(field);
    track("lead_form_field_completed", { ...about, field });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    track("lead_form_submit_clicked", about);
    setError("");

    const mobile = normaliseSaudiMobile(value("phone"));
    const wrong = [...(value("name").length < 2 ? ["name"] : []), ...(mobile ? [] : ["phone"]), ...(value("sector") ? [] : ["sector"])];
    const badEmail = Boolean(value("email")) && !EMAIL.test(value("email"));
    if (wrong.length > 0 || badEmail) {
      track("lead_form_validation_failed", { ...about, fields: [...wrong, ...(badEmail ? ["email"] : [])] });
      return setError(wrong.length > 0 ? copy.errors.fields : copy.errors.email);
    }
    if (data.get("consent") !== "yes") {
      track("lead_form_validation_failed", { ...about, fields: ["consent"] });
      setError(copy.errors.consent);
      return element.querySelector<HTMLInputElement>('[name="consent"]')?.focus();
    }
    // The trap field is off screen and out of the tab order: only a program fills it.
    if (value("website")) return setSent(true);

    setBusy(true);
    await tokenReady();
    // The token field is filled now; read the form again so it is included.
    const filled = new FormData(element);
    filled.delete("website");
    // The visitor's PostHog id goes with the lead, so the server's `lead_recorded` lands on the same person.
    const posthog = startedPostHog();
    if (posthog?.__loaded) {
      filled.set("ph_distinct_id", posthog.get_distinct_id());
      const session = posthog.get_session_id();
      if (session) filled.set("ph_session_id", session);
    }

    try {
      const result = await submitLead(FORM, null, filled);
      if (result.ok) {
        delivered.current = true;
        track("lead_form_submitted", about);
        if (mobile) {
          withPostHog((client) =>
            client.identify(
              mobile,
              { name: value("name"), phone: mobile, email: value("email") || undefined, company: value("company") || undefined, business_sector: value("sector") },
              { first_lead_form: FORM, first_lead_page: value("page_path") || undefined },
            ),
          );
        }
        // GTM's queue; created here if GTM has not loaded yet.
        window.dataLayer = window.dataLayer ?? [];
        window.dataLayer.push({ ...gtmLeadEvent });
        setSent(true);
      } else {
        track("lead_form_submit_failed", { ...about, reason: result.reason ?? "unknown" });
        // The server's email check is stricter than the browser's: say which field it was.
        setError(result.reason === "invalid" && result.fields?.includes("email") ? copy.errors.email : result.message || copy.errors.failed);
      }
    } catch {
      track("lead_form_submit_failed", { ...about, reason: "network" });
      setError(copy.errors.failed);
    } finally {
      newToken();
      setBusy(false);
    }
  };

  const another = () => {
    track("lead_form_reset_clicked", about);
    started.current = null;
    delivered.current = false;
    completed.current.clear();
    focusName.current = true;
    setSent(false);
  };

  if (sent) {
    return (
      <div className="ao-form-success" id="form-success" role="status">
        <div className="ao-success-mark">✓</div>
        <h2>{copy.success.heading}</h2>
        <p>{copy.success.body}</p>
        <button type="button" onClick={another}>
          {copy.success.another}
        </button>
      </div>
    );
  }

  return (
    <div id="form-content">
      <h2 className="ao-form-badge">{copy.heading}</h2>
      <p className="ao-form-intro">{copy.intro}</p>
      <form
        ref={form}
        id="lead-form-element"
        name={gtmLeadEvent.form_name}
        noValidate
        onSubmit={submit}
        onFocus={() => {
          if (started.current !== null) return;
          started.current = Date.now();
          track("lead_form_started", about);
        }}
      >
        <div className="ao-field">
          <label htmlFor="name">
            {copy.name} <b>*</b>
          </label>
          <input id="name" name="name" type="text" minLength={2} maxLength={100} autoComplete="name" placeholder={copy.namePlaceholder} required onBlur={(event) => complete("name", event.target.value)} />
        </div>
        <div className="ao-field">
          <label htmlFor="phone">
            {copy.phone} <b>*</b>
          </label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder={copy.phonePlaceholder} required onBlur={(event) => complete("phone", event.target.value)} />
        </div>
        <div className="ao-field">
          <label htmlFor="sector">
            {copy.activity} <b>*</b>
          </label>
          <select id="sector" name="sector" required defaultValue="" onChange={(event) => complete("sector", event.target.value)}>
            <option value="" disabled>
              {copy.activityChoose}
            </option>
            {activities.map((activity) => (
              <option key={activity}>{activity}</option>
            ))}
          </select>
        </div>
        <div className="ao-field">
          <label htmlFor="company">
            {copy.company} <span>{copy.optional}</span>
          </label>
          <input id="company" name="company" type="text" maxLength={120} autoComplete="organization" placeholder={copy.companyPlaceholder} onBlur={(event) => complete("company", event.target.value)} />
        </div>
        <div className="ao-field">
          <label htmlFor="email">
            {copy.email} <span>{copy.optional}</span>
          </label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={320} placeholder={copy.emailPlaceholder} onBlur={(event) => complete("email", event.target.value)} />
        </div>
        <div className="ao-honeypot" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="ao-consent-row">
          <input type="checkbox" id="consent" name="consent" value="yes" required onChange={(event) => track("lead_form_consent_changed", { ...about, checked: event.target.checked })} />
          <div>
            <label htmlFor="consent">{copy.consent}</label>{" "}
            <a href={termsUrl} target="_blank" rel="noopener noreferrer" data-track="lead_form_terms_clicked">
              {copy.terms}
            </a>
          </div>
        </div>

        <input type="hidden" name="locale" value={locale} />
        {context && <input type="hidden" name="page_path" value={context.path} />}
        {context?.attribution.map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
        <Turnstile key={round} locale={locale} onToken={onToken} />

        <p className="ao-form-error" id="form-error" role="alert" hidden={!error}>
          {error}
        </p>
        <button className="ao-submit-button" id="submit" type="submit" disabled={busy}>
          <span className="ao-vom-caret" aria-hidden="true" />
          {busy ? copy.sending : copy.submit}
        </button>
      </form>
    </div>
  );
}
