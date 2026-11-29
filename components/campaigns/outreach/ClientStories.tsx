"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics/track";

interface Story {
  logo?: string;
  initial?: string;
  quote: string;
  author: string;
  company: string;
}

interface Copy {
  label: string;
  dotsLabel: string;
  next: string;
  previous: string;
  browseFrom: string;
  showFull: readonly [string, string];
  nowShown: string;
  nowFeatured: string;
}

/**
 * Customers' words: one quote shown large and two small ones beside it. The
 * arrows and dots page through the small ones; pressing a small one swaps it
 * with the large one, which then takes focus. What changed is announced for
 * screen readers. Before the page's scripts run, the first three quotes show.
 */
export function ClientStories({ stories, copy }: { stories: Story[]; copy: Copy }) {
  // Positions in `stories`: the large quote, and the others in browsing order.
  const [featured, setFeatured] = useState(0);
  const [previews, setPreviews] = useState(() => stories.map((_, index) => index).slice(1));
  const [start, setStart] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const main = useRef<HTMLElement>(null);
  const focusMain = useRef(false);

  useEffect(() => {
    if (!focusMain.current) return;
    focusMain.current = false;
    main.current?.focus({ preventScroll: true });
  }, [featured]);

  const second = (from: number) => previews[(from + 1) % previews.length];
  const browse = (index: number, method: string) => {
    const next = (index + previews.length) % previews.length;
    setStart(next);
    setAnnouncement(`${copy.nowShown}${stories[previews[next]].author}، ${stories[second(next)].author}`);
    track("testimonial_slide_changed", { index: next, method });
  };
  const select = (story: number) => {
    const place = previews.indexOf(story);
    if (place < 0) return;
    setPreviews(previews.map((each, index) => (index === place ? featured : each)));
    setFeatured(story);
    focusMain.current = true;
    setAnnouncement(`${copy.nowFeatured}${stories[story].author}`);
    track("testimonial_slide_changed", { index: story, method: "select" });
  };

  const shown = [featured, previews[start], second(start)];

  return (
    <>
      <div className="ao-client-stories" id="client-stories" role="group" aria-label={copy.label}>
        {shown.map((index) => {
          const story = stories[index];
          const large = index === featured;
          return (
            <figure className="ao-client-story" key={index} ref={large ? main : undefined} tabIndex={large ? -1 : undefined}>
              <div className="ao-story-logo">
                {story.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a small logo: one optimised file, no srcset.
                  <img src={story.logo} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="ao-story-initial" aria-hidden="true">
                    {story.initial}
                  </span>
                )}
              </div>
              <blockquote>{story.quote}</blockquote>
              <figcaption>
                <strong>{story.author}</strong>
                <span>{story.company}</span>
              </figcaption>
              {!large && <button type="button" className="ao-story-select" aria-label={`${copy.showFull[0]}${story.author}${copy.showFull[1]}`} onClick={() => select(index)} />}
            </figure>
          );
        })}
      </div>
      <div className="ao-story-controls">
        <div className="ao-story-dots" aria-label={copy.dotsLabel} role="group">
          {previews.map((story, index) => (
            <button key={index} type="button" aria-current={index === start} aria-label={`${copy.browseFrom}${stories[story].author}`} onClick={() => browse(index, "dot")} />
          ))}
        </div>
        <div className="ao-story-arrows" dir="ltr">
          <button className="ao-story-next" type="button" aria-label={copy.next} aria-controls="client-stories" onClick={() => browse(start + 1, "next")}>
            <span aria-hidden="true" />
          </button>
          <button className="ao-story-prev" type="button" aria-label={copy.previous} aria-controls="client-stories" onClick={() => browse(start - 1, "previous")}>
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className="ao-story-announcement" role="status">
        {announcement}
      </p>
    </>
  );
}
