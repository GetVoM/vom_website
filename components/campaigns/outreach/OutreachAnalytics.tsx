"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics/track";

/**
 * What the campaign page's server-rendered parts cannot say for themselves:
 *
 * - `campaign_section_viewed`, once for each part marked `data-ao-view`, when it
 *   crosses the middle of the screen, with the seconds since the page opened: how
 *   far down visitors get before they ask for a demo, or leave;
 * - `faq_opened` for the page's questions, which do not carry the main site's
 *   `faq` class (and its styles) that the click listener looks for.
 *
 * Clicks are named by the delegated listener (components/analytics/Tracker.tsx)
 * from the `data-track` attributes in the markup. Renders nothing.
 */
export function OutreachAnalytics({ campaign }: { campaign: string }) {
  useEffect(() => {
    const opened = Date.now();
    const seen = new Set<string>();
    // A line across the middle of the screen: a part of any height is "viewed" when it reaches it.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const section = entry.target instanceof HTMLElement ? entry.target.dataset.aoView : undefined;
          if (!entry.isIntersecting || !section || seen.has(section)) continue;
          seen.add(section);
          observer.unobserve(entry.target);
          track("campaign_section_viewed", { campaign, section, seconds: Math.round((Date.now() - opened) / 1000) });
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const element of document.querySelectorAll("[data-ao-view]")) observer.observe(element);

    // `toggle` does not bubble, so it is heard on the way down.
    const onToggle = (event: Event) => {
      const details = event.target;
      if (!(details instanceof HTMLDetailsElement) || !details.open || !details.closest(".ao-faq-list")) return;
      const question = (details.querySelector("summary")?.textContent ?? "").trim().slice(0, 120);
      track("faq_opened", { location: "faq", locale: "ar", question });
    };
    document.addEventListener("toggle", onToggle, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("toggle", onToggle, true);
    };
  }, [campaign]);
  return null;
}
