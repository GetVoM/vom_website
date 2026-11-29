"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics/track";

/**
 * The campaign page's section links. From 721 px up they sit in the header; on a
 * phone the button opens them as a panel under it. The panel closes on a link, a
 * click elsewhere, Escape (focus returns to the button) and when the window
 * grows past the phone layout.
 */
export function HeaderMenu({ label, navLabel, links }: { label: string; navLabel: string; links: readonly { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest(".ao-header")) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const phone = window.matchMedia("(max-width: 720px)");
    const onResize = () => setOpen(false);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    phone.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      phone.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        className="ao-menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="main-menu"
        onClick={() => {
          if (!open) track("mobile_menu_opened", {});
          setOpen(!open);
        }}
      >
        {label} <span aria-hidden="true">☰</span>
      </button>
      <nav id="main-menu" aria-label={navLabel} className={open ? "ao-is-open" : undefined} onClick={() => setOpen(false)}>
        {links.map((link) => (
          <a key={link.href} href={link.href} data-track="nav_link_clicked" data-track-group="campaign">
            {link.label}
          </a>
        ))}
      </nav>
    </>
  );
}
