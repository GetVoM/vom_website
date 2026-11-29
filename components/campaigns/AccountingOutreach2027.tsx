import type { CSSProperties } from "react";
import Image from "@/components/ui/Image";
import { ClientStories } from "@/components/campaigns/outreach/ClientStories";
import { ClientsWall } from "@/components/campaigns/outreach/ClientsWall";
import { HeaderMenu } from "@/components/campaigns/outreach/HeaderMenu";
import { OutreachAnalytics } from "@/components/campaigns/outreach/OutreachAnalytics";
import { OutreachForm } from "@/components/campaigns/outreach/OutreachForm";
import { VisitsPlayer } from "@/components/campaigns/outreach/VisitsPlayer";
import { accountingOutreach2027 as page } from "@/lib/content/campaigns/accounting-outreach-2027";
import { staticSrc } from "@/lib/images";
import { site } from "@/lib/seo/site";
import "./accounting-outreach-2027.css";

/** The chevron of the VoM mark that leads every button on this page. */
const Caret = () => <span className="ao-vom-caret" aria-hidden="true" />;

/** A link that brings the visitor to the form; the click is counted with the section it sits in. */
function FormLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <a className={className} href="#lead-form" data-track="lead_cta_clicked">
      <Caret />
      {children}
    </a>
  );
}

const Lines = ({ lines }: { lines: readonly [string, string] }) => (
  <>
    {lines[0]}
    <br />
    {lines[1]}
  </>
);

/**
 * The 2027 accounting outreach campaign page (`/2027-accounting-outreach/`): a
 * paid-campaign page whose one job is the demo request form. It is the owner's
 * approved design (2026-11-29) ported as it stands, with its own header, footer
 * and colours, apart from the main site's look on purpose. Copy:
 * lib/content/campaigns/accounting-outreach-2027.ts. Styles:
 * ./accounting-outreach-2027.css (every class starts `ao-`).
 *
 * `data-track-section` names each part for the click listener
 * (components/analytics/Tracker.tsx); `data-ao-view` marks the parts whose
 * viewing is counted (./outreach/OutreachAnalytics.tsx).
 */
export function AccountingOutreach2027() {
  const { header, hero, form, clients, video, features, meeting, faq, closing, footer } = page;
  const logo = (src: string) => staticSrc(src, 236);
  const lanes = clients.lanes.map((lane) => lane.map((item) => ({ alt: item.alt, src: logo(item.src) })));
  const stories = clients.stories.map((story) => ({ ...story, logo: story.logo && logo(story.logo) }));
  const visits = video.visits.map((visit) => ({ ...visit, thumb: staticSrc(visit.thumb, 76) }));

  return (
    <div className="ao ao-hero-title" style={{ "--ao-signature": `url(${staticSrc(page.signature, 2560)})` } as CSSProperties}>
      <header className="ao-site-header" data-track-section="header">
        <div className="ao-header ao-shell">
          <a className="ao-brand" href="#top" aria-label={header.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the logo lockup, an SVG served as is. */}
            <img src={site.logo} alt={header.brand} width={160} height={29} />
          </a>
          <HeaderMenu label={header.menu} navLabel={header.navLabel} links={header.nav} />
          <FormLink className="ao-header-cta">{header.cta}</FormLink>
        </div>
      </header>

      <main>
        <section className="ao-hero" id="top" data-track-section="hero" data-ao-view="hero">
          <div className="ao-shell ao-hero-grid">
            <div className="ao-hero-copy">
              <div className="ao-hero-photo">
                <Image src={hero.photo.src} alt={hero.photo.alt} width={hero.photo.width} height={hero.photo.height} sizes="(min-width: 951px) 750px, (min-width: 721px) 55vw, calc(100vw - 32px)" preload />
              </div>
              <div className="ao-eyebrow">
                <i /> {hero.eyebrow}
              </div>
              <h1>
                {hero.heading[0]}
                <br />
                <em>{hero.heading[1]}</em>
              </h1>
              <p className="ao-hero-sub">{hero.sub}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- an SVG served as is. */}
              <img className="ao-zatca-mark ao-hero-authority" src={hero.zatca.src} alt={hero.zatca.alt} width={hero.zatca.width} height={hero.zatca.height} />
              <div className="ao-hero-benefits">
                {hero.benefits.map((benefit) => (
                  <span key={benefit}>
                    <i aria-hidden="true">✓</i>
                    {benefit}
                  </span>
                ))}
              </div>
              <FormLink className="ao-mobile-hero-cta">{hero.cta}</FormLink>
            </div>

            <div className="ao-form-wrap" id="lead-form" data-track-section="lead_form" data-ao-view="lead_form">
              <div className="ao-lead-card">
                <OutreachForm copy={form} termsUrl={page.termsUrl} />
              </div>
            </div>
          </div>
          <div className="ao-hero-bottom ao-shell">
            <a href="#customers" data-track="contents_link_clicked" data-track-surface="campaign_hero" data-track-target="customers">
              {hero.more}
            </a>
          </div>
        </section>

        <section className="ao-client-section" id="customers" data-track-section="customers" data-ao-view="customers">
          <div className="ao-shell">
            <div className="ao-client-heading">
              <div className="ao-client-heading-copy">
                <h2>{clients.heading}</h2>
                <p>{clients.lede}</p>
              </div>
              <div className="ao-trust-block">
                <div className="ao-trust-note">
                  <strong>
                    <bdi dir="ltr">{clients.count}</bdi>
                  </strong>
                  <small>{clients.countLabel}</small>
                </div>
              </div>
            </div>
            <ClientsWall lanes={lanes} label={clients.wallLabel} pause={clients.pause} play={clients.play} />
            <ClientStories
              stories={stories}
              copy={{
                label: clients.storiesLabel,
                dotsLabel: clients.dotsLabel,
                next: clients.next,
                previous: clients.previous,
                browseFrom: clients.browseFrom,
                showFull: clients.showFull,
                nowShown: clients.nowShown,
                nowFeatured: clients.nowFeatured,
              }}
            />
          </div>
        </section>

        <section className="ao-video-section" id="video" aria-labelledby="visits-title" data-track-section="video" data-ao-view="video">
          <div className="ao-shell ao-video-grid">
            <div className="ao-video-copy">
              <h2 id="visits-title">{video.heading}</h2>
              <p>{video.lede}</p>
              <FormLink className="ao-video-cta">{video.cta}</FormLink>
            </div>
            <VisitsPlayer
              visits={visits}
              cover={{ ...video.cover, src: staticSrc(video.cover.src, 1376) }}
              copy={{ coverLabel: video.coverLabel, coverCaption: video.coverCaption, frameTitle: video.frameTitle, full: video.full, finished: video.finished, unavailable: video.unavailable }}
            />
          </div>
        </section>

        <section className="ao-features-section" id="why" data-track-section="features" data-ao-view="features">
          <div className="ao-shell">
            <div className="ao-section-head">
              <div>
                <h2>
                  {features.heading[0]}
                  <br />
                  <span>{features.heading[1]}</span>
                </h2>
                <p className="ao-features-intro">{features.intro}</p>
              </div>
            </div>
            <div className="ao-feature-split">
              <div className="ao-feature-photo">
                <Image src={features.photo.src} alt={features.photo.alt} width={features.photo.width} height={features.photo.height} sizes="(min-width: 721px) 582px, calc(100vw - 32px)" />
              </div>
              <div className="ao-feature-grid">
                {features.items.map((item) => (
                  <article className="ao-feature-card" key={item.number}>
                    <span className="ao-number-badge">{item.number}</span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <div className="ao-feature-link">
              <FormLink>{features.cta}</FormLink>
            </div>
          </div>
        </section>

        <section id="meeting" className="ao-how-section" aria-labelledby="meeting-heading" data-track-section="meeting" data-ao-view="meeting">
          <div className="ao-shell ao-meeting-panel">
            <div className="ao-meeting-copy">
              <h2 id="meeting-heading">{meeting.heading}</h2>
              <p>{meeting.body}</p>
              {/* Counted as `demo_booking_clicked` by the click listener, from its address. */}
              <a className="ao-meeting-cta" href={site.demo}>
                <Caret />
                {meeting.cta}
              </a>
            </div>
            <Image className="ao-meeting-photo" src={meeting.photo.src} alt={meeting.photo.alt} width={meeting.photo.width} height={meeting.photo.height} sizes="(min-width: 721px) 500px, calc(100vw - 80px)" />
          </div>
        </section>

        <section className="ao-faq-section" id="faq" data-track-section="faq" data-ao-view="faq">
          <div className="ao-shell ao-faq-grid">
            <div>
              <h2>
                <Lines lines={faq.heading} />
              </h2>
              <p>{faq.lede}</p>
            </div>
            <div className="ao-faq-list">
              {faq.items.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="ao-closing" data-track-section="closing" data-ao-view="closing">
          <div className="ao-shell ao-closing-inner">
            <div>
              <h2>
                <Lines lines={closing.heading} />
              </h2>
              <p>{closing.body}</p>
            </div>
            <FormLink>{closing.cta}</FormLink>
          </div>
        </section>
      </main>

      <footer className="ao-footer ao-shell" data-track-section="footer">
        <div className="ao-footer-brand">
          {/* eslint-disable-next-line @next/next/no-img-element -- the logo lockup, an SVG served as is. */}
          <img src={site.logo} alt={header.brand} width={115} height={21} loading="lazy" />
        </div>
        <div>
          <a href={page.siteUrl} target="_blank" rel="noopener noreferrer" data-track="footer_link_clicked" data-track-group="campaign">
            {footer.site}
          </a>
          <a href={page.termsUrl} target="_blank" rel="noopener noreferrer" data-track="footer_link_clicked" data-track-group="campaign">
            {footer.terms}
          </a>
        </div>
        <small>{footer.copyright}</small>
      </footer>

      <OutreachAnalytics campaign={page.campaign} />
    </div>
  );
}
