/**
 * The 2027 accounting outreach campaign form (getvom.com/2027-accounting-outreach/):
 * what the client form and the server schema share. Kept free of imports so the
 * client bundle and `node --test` can load it.
 */

/** The form's name in the `leads` table and in the admin filter: the page's slug (owner, 2026-11-29). */
export const ACCOUNTING_OUTREACH_FORM = "2027-accounting-outreach";

/** The kinds of business the form offers, in the design's order. One is required. */
export const activities = ["تجارة ومتاجر إلكترونية", "مطاعم ومقاهي", "خدمات ومكاتب", "عقارات ومقاولات", "أنشطة أخرى"] as const;

/**
 * What Google Tag Manager hears once a lead is saved, in the design's words. The
 * container (GTM-PS28X6L) has no trigger for this event yet: the older campaign's
 * conversions hang on `elementor_form_success`. Until a trigger is added in GTM,
 * this page's leads fire no ad conversion.
 */
export const gtmLeadEvent = { event: "generate_lead", form_name: "demo_request" } as const;
