"use client";

import { useEffect } from "react";

/**
 * Counts one view of an article. Waits until the browser is idle, so it never
 * competes with the page, and sends once per browser per article. Only on the
 * live site, so local and preview visits do not count. Renders nothing; the
 * server decides whether this visitor is new (app/api/views).
 */
export function ViewCounter({ postId }: { postId: string }) {
  useEffect(() => {
    if (location.hostname !== "getvom.com" && location.hostname !== "www.getvom.com") return;
    const flag = `v:${postId}`;
    try {
      if (localStorage.getItem(flag)) return;
    } catch {
      return;
    }
    const send = () => {
      // With the trailing slash: the site redirects the address without it, and a POST should not be redirected.
      fetch("/api/views/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: postId }), keepalive: true })
        .then((response) => {
          if (response.ok) localStorage.setItem(flag, "1");
        })
        .catch(() => {});
    };
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(send, { timeout: 3000 });
      return () => window.cancelIdleCallback(handle);
    }
    const timer = setTimeout(send, 2000);
    return () => clearTimeout(timer);
  }, [postId]);
  return null;
}
