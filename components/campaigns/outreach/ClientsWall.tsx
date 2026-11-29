"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/track";

interface Logo {
  src: string;
  alt: string;
}

/**
 * The two moving rows of customer logos, and the link under them that stops and
 * restarts the movement. Each row is drawn twice so the loop has no seam; the
 * second copy is hidden from assistive technology. With reduced motion the rows
 * stand still and scroll by hand (the stylesheet), and the link is not shown.
 */
export function ClientsWall({ lanes, label, pause, play }: { lanes: Logo[][]; label: string; pause: string; play: string }) {
  const [paused, setPaused] = useState(false);

  return (
    <>
      <div className="ao-clients-wall" id="clients-wall" role="group" aria-label={label} data-paused={paused ? "" : undefined}>
        {lanes.map((lane, row) => (
          <div className="ao-client-lane" key={row}>
            <div className="ao-client-track">
              {[false, true].map((copy) => (
                <ul key={String(copy)} aria-hidden={copy || undefined}>
                  {lane.map((logo) => (
                    <li key={logo.src}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- a small logo: one optimised file, no srcset. */}
                      <img src={logo.src} alt={copy ? "" : logo.alt} width={136} height={52} loading="lazy" decoding="async" />
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="ao-motion-actions">
        <button
          type="button"
          className="ao-motion-toggle"
          aria-controls="clients-wall"
          onClick={() => {
            track("logo_motion_toggled", { paused: !paused });
            setPaused(!paused);
          }}
        >
          {paused ? play : pause}
        </button>
      </div>
    </>
  );
}
