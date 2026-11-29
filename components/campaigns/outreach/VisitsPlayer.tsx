"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { track } from "@/lib/analytics/track";

interface Visit {
  videoId: string;
  start: number;
  end: number;
  label: string;
  thumb: string;
  name: string;
  length: string;
}

interface Copy {
  coverLabel: string;
  coverCaption: string;
  frameTitle: string;
  full: string;
  finished: string;
  unavailable: string;
}

const PLAYER = "https://www.youtube-nocookie.com";
const ENDED = 0;
const PLAYING = 1;

/**
 * The customer visits: a 43-second summary made of one short stretch from each
 * of the three interviews, played one after the other in place, and under it the
 * links to the full interviews on YouTube.
 *
 * Only the cover image ships with the page; YouTube's player loads when the
 * visitor presses play. The cover is a real link to the first interview, so it
 * works without scripts and with a modified click. The stretches are chained by
 * talking to the player frame directly (the messages YouTube's own IFrame API
 * sends), so no script from youtube.com is loaded and the site's
 * Content-Security-Policy stays as it is. If the player reports an error, the
 * cover returns with a line pointing at the full interviews.
 */
export function VisitsPlayer({ visits, cover, copy }: { visits: Visit[]; cover: { src: string; width: number; height: number }; copy: Copy }) {
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const coverLink = useRef<HTMLAnchorElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (playing) return;
    if (restoreFocus.current && document.activeElement === document.body) coverLink.current?.focus({ preventScroll: true });
    restoreFocus.current = false;
  }, [playing]);

  useEffect(() => {
    const player = frame.current;
    if (!playing || !player) return;
    player.focus();
    let index = 0;
    let heard = false;
    const send = (message: Record<string, unknown>) => player.contentWindow?.postMessage(JSON.stringify({ ...message, id: "ao-visits", channel: "widget" }), PLAYER);
    const stop = (message: string) => {
      restoreFocus.current = true;
      setStatus(message);
      setPlaying(false);
    };
    const next = () => {
      index++;
      if (index === visits.length) {
        track("video_summary_finished", { clips: visits.length });
        return stop(copy.finished);
      }
      const { videoId, start, end, name } = visits[index];
      setStatus(`${index + 1} / ${visits.length} · ${name}`);
      send({ event: "command", func: "loadVideoById", args: [{ videoId, startSeconds: start, endSeconds: end }] });
    };

    // The player speaks only once it has been greeted, and it may not be listening yet: greet until it answers.
    const greet = () => send({ event: "listening" });
    const greeting = window.setInterval(() => !heard && greet(), 250);
    player.addEventListener("load", greet);

    // A stretch can end only after it has played: the player repeats the last "ended" while the next one loads.
    let played = false;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== PLAYER || event.source !== player.contentWindow || typeof event.data !== "string") return;
      let data: { event?: string; info?: unknown };
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!heard) {
        heard = true;
        send({ event: "command", func: "addEventListener", args: ["onStateChange"] });
        send({ event: "command", func: "addEventListener", args: ["onError"] });
      }
      if (data.event === "onError") return stop(copy.unavailable);
      const info = data.info;
      const state = data.event === "onStateChange" ? info : data.event === "infoDelivery" && typeof info === "object" && info !== null && "playerState" in info ? info.playerState : undefined;
      if (state === PLAYING) played = true;
      if (state !== ENDED || !played) return;
      played = false;
      next();
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(greeting);
      player.removeEventListener("load", greet);
      window.removeEventListener("message", onMessage);
    };
  }, [playing, visits, copy.finished, copy.unavailable]);

  const play = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Played here, so the click listener (on the document, like React's own) must not also count it as a link out to YouTube.
    event.nativeEvent.stopImmediatePropagation();
    track("video_played", { video_id: visits[0].videoId, trigger: "summary_cover" });
    setStatus(`1 / ${visits.length} · ${visits[0].name}`);
    setPlaying(true);
  };

  const first = visits[0];
  const source = () => {
    const url = new URL(`${PLAYER}/embed/${first.videoId}`);
    url.search = new URLSearchParams({ autoplay: "1", playsinline: "1", rel: "0", enablejsapi: "1", origin: window.location.origin, start: String(first.start), end: String(first.end) }).toString();
    return url.href;
  };

  return (
    <div className="ao-visits-player">
      <div className="ao-video-frame" id="visit-player">
        {playing ? (
          <iframe ref={frame} src={source()} title={copy.frameTitle} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <a ref={coverLink} className="ao-visit-cover" href={`https://www.youtube.com/watch?v=${first.videoId}`} target="_blank" rel="noopener noreferrer" aria-label={copy.coverLabel} onClick={play}>
            {/* eslint-disable-next-line @next/next/no-img-element -- one optimised file; the frame is at most 688 px wide. */}
            <img src={cover.src} width={cover.width} height={cover.height} loading="lazy" decoding="async" alt="" />
            <span aria-hidden="true">▶</span>
            <b>{copy.coverCaption}</b>
          </a>
        )}
      </div>
      <p id="visit-status" role="status">
        {status}
      </p>
      <p className="ao-full-visits">{copy.full}</p>
      <ol className="ao-visit-list" aria-label={copy.full}>
        {visits.map((visit) => (
          <li key={visit.videoId}>
            <a
              className="ao-visit-choice"
              href={`https://www.youtube.com/watch?v=${visit.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={visit.label}
              data-track="video_playlist_item_selected"
              data-track-video-id={visit.videoId}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a 38 px thumbnail. */}
              <img src={visit.thumb} width={160} height={90} loading="lazy" decoding="async" alt="" />
              <span>{visit.name}</span>
              <small dir="ltr">{visit.length}</small>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
