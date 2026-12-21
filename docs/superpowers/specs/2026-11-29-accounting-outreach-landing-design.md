# 2027 accounting outreach landing page

Owner decisions of 2026-11-29. Address: `/2027-accounting-outreach/`.

## Intent

A paid-campaign page for marketing only. Its one job is the demo request form; the only thing measured is leads. Arabic only, `noindex, follow`, out of the sitemap, linked from nowhere on the site.

## What the owner decided

- **The design is the reference, exactly.** The page is the owner's approved design (`hero-title.html` on the design review site, read on 2026-11-29): same layout, colours, images, form and behaviour, **even where it differs from the site's identity**. Its dark greens and teal shades (`#067969`, `#102f30`, `#0e3a36` and the rest) break the one-teal rule on purpose, for this page only.
- **The copy is the design's, word for word**, including «5,000+ منشأة تعمل على ڤوم في السعودية», the eight customer quotes with names and companies, the 48 customer logos on the wall, «17 تقريرًا ماليًا» and the FAQ answers. This overrides the no-invented-facts check for this page: the owner supplied them. Do not reword without the owner.
- **Its own header and footer.** No site navigation.
- **PostHog on every step towards a lead.**

## Approaches

1. **Port the design's CSS as a page-scoped stylesheet (chosen).** The design's two stylesheets are converted rule for rule: every class gets an `ao-` prefix and every element rule stays inside `.ao`, so nothing leaks to or from `app/globals.css`. Only this page loads the file. Closest to "exactly", and no weight added to other pages.
2. Rebuild it with Tailwind utilities and the site tokens. Rejected: the tokens are the wrong colours here, and a rewrite drifts from the reference.
3. Serve the design's HTML as a static file. Rejected: no lead storage, no Turnstile, no PostHog, no fonts or image pipeline.

## How it is built

- Route: `app/(campaigns)/2027-accounting-outreach/page.tsx`, under the campaigns root layout (GTM in production, the click tracker, no site chrome). The slug is excluded from the Arabic rewrite in `next.config.ts`.
- Page: `components/campaigns/AccountingOutreach2027.tsx` (server) with client parts in `components/campaigns/outreach/`: the phone menu, the logo wall's pause link, the quotes browser, the visits video, the form, and the view tracker.
- Copy: `lib/content/campaigns/accounting-outreach-2027.ts`. Styles: `components/campaigns/accounting-outreach-2027.css`.
- Images: the design's own files in `public/campaigns/2027-accounting-outreach/`, through `pnpm optimize:images`. The header and footer logo is the site's SVG lockup (the same artwork as the design's raster). Type is the site's IBM Plex (the design names the same face).
- Form: `2027-accounting-outreach` in `lib/leads/forms.ts`. Name, Saudi mobile and kind of business required; company optional; email optional (added by the owner on 2026-12-21, under the company field, saved in the `email` column; leads before that date have none); consent required and saved with the lead. Saved through `submitLead` to the `leads` table and shown in the admin. Turnstile is kept (invisible unless it has doubts); the design's hidden "Website" field is kept as a trap.
- Video: the 43-second summary chains one stretch from each of three interviews. It talks to the YouTube no-cookie player frame directly, so no youtube.com script loads and the CSP is unchanged.

## Events

Catalogue: `lib/analytics/events.ts`.

| Event | When |
|---|---|
| `campaign_section_viewed` | each section (hero, lead_form, customers, video, features, meeting, faq, closing) crosses mid-screen, once, with seconds since load |
| `lead_cta_clicked` | any link to the form; `location` is its section |
| `lead_form_started` | first focus in the form |
| `lead_form_field_completed` | a field left filled, once per field (name only, never the value) |
| `lead_form_consent_changed` | the consent box ticked or cleared |
| `lead_form_submit_clicked` | submit pressed |
| `lead_form_validation_failed` | with the failing fields |
| `lead_form_submit_failed` | with the reason |
| `lead_form_submitted` | lead saved; the visitor is identified by mobile, with name, email, company and sector as person properties |
| `lead_form_abandoned` | left with the form started and not sent: fields filled, seconds |
| `lead_form_reset_clicked`, `lead_form_terms_clicked` | "send another"; the terms link |
| `lead_recorded`, `lead_rejected` | server side, with UTM, click ids and sector |
| `demo_booking_clicked` | the Calendly button |
| `video_played`, `video_summary_finished`, `video_playlist_item_selected` | the summary and the full interviews |
| `testimonial_slide_changed`, `logo_motion_toggled`, `faq_opened`, `nav_link_clicked`, `mobile_menu_opened`, `contents_link_clicked`, `footer_link_clicked` | the rest of the page |

## Open with the owner

- **GTM.** On success the form pushes the design's `{ event: "generate_lead", form_name: "demo_request" }`. The container's ad conversions (Meta Lead, Google Ads, GA4) hang on `elementor_form_success` with the old form id, so this page fires none of them until a trigger is added in GTM, or the owner asks for the old event to be pushed instead.
- The footer says «© 2026 ڤوم», as designed.
