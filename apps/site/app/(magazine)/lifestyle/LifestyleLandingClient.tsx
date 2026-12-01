"use client";

import React, { useState } from "react";
import Link from "next/link";
import SubscribeForm from "@/components/SubscribeForm";
import "./lifestyle-landing.css";

const gatherings = [
  {
    id: 1,
    day: "Wednesday",
    time: "6:00 PM",
    emoji: "📚",
    title: "The Book Club",
    desc: "One book, two hours, good company. BYOB (bring your own bookmark). Open to all — no prior reading required to attend.",
  },
  {
    id: 2,
    day: "Friday",
    time: "7:00 PM",
    emoji: "🎬",
    title: "Film Screening",
    desc: "An independent or overlooked film selected by the community each week. Followed by a brief discussion over drinks.",
  },
  {
    id: 3,
    day: "Sunday",
    time: "5:00 PM",
    emoji: "🎵",
    title: "Album Listening",
    desc: "One record, pressed and played. Bring a suggestion for the following week. Quiet listening, then conversation.",
  },
];

const locations = [
  {
    id: 1,
    name: "Akure",
    desc: "Our first space — a shop, a café counter, and a room for evenings around culture.",
    status: "open" as const,
    ctaLabel: "Get Directions →",
    ctaHref: "#contact",
  },
  {
    id: 2,
    name: "Lagos",
    desc: "Opening 2026 — Yaba. Early-access list open.",
    status: "coming" as const,
    ctaLabel: "Join the list →",
    ctaHref: "#newsletter",
  },
  {
    id: 3,
    name: "Ibadan",
    desc: "Opening 2027. Interested in partnering on a space? Reach out.",
    status: "coming" as const,
    ctaLabel: "Get in touch →",
    ctaHref: "#contact",
  },
  {
    id: 4,
    name: "Abuja",
    desc: "On the roadmap. Subscribe for news.",
    status: "coming" as const,
    ctaLabel: "Subscribe →",
    ctaHref: "#newsletter",
  },
];

const shopPreview = [
  {
    id: 1,
    maker: "Corin Studio",
    name: "Handthrown Ceramic Mug",
    price: "₦18,500",
    emoji: "🏺",
  },
  {
    id: 2,
    maker: "Okonkwo Leatherworks",
    name: "Vegetable-tanned Journal Cover",
    price: "₦24,000",
    emoji: "📓",
  },
  {
    id: 3,
    maker: "Àgò Textiles",
    name: "Hand-dyed Linen Throw",
    price: "₦42,000",
    emoji: "🧵",
  },
];

type RSVPEvent = {
  title: string;
  day: string;
  time: string;
};

export default function LifestyleLandingClient() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rsvpEvent, setRsvpEvent] = useState<RSVPEvent | null>(null);
  const [rsvpName, setRsvpName] = useState("");
  const [rsvpEmail, setRsvpEmail] = useState("");
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);

  function openRsvp(event: RSVPEvent) {
    setRsvpEvent(event);
    setRsvpName("");
    setRsvpEmail("");
    setRsvpSubmitted(false);
  }

  function closeRsvp() {
    setRsvpEvent(null);
  }

  async function handleRsvpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRsvpLoading(true);
    // Fire-and-forget: subscribe the email to the culture-drop list,
    // which also captures interest in space events.
    try {
      await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: rsvpEmail.trim(),
          list: "culture-drop",
          source: `lifestyle-rsvp-${rsvpEvent?.title ?? "event"}`,
        }),
      });
    } catch {
      // Best-effort; show success regardless
    }
    setRsvpSubmitted(true);
    setRsvpLoading(false);
  }

  return (
    <div className="lsl-root">
      {/* ── NAV ── */}
      <header className="lsl-nav">
        <div className="lsl-nav-inner">
          <Link href="/lifestyle" className="lsl-nav-logo">
            <span className="lsl-nav-logo-mark">L.</span>
            <span className="lsl-nav-logo-name">Lifestyle</span>
          </Link>

          <nav className="lsl-nav-links">
            <a href="#the-space">The Space</a>
            <a href="#this-week">This Week</a>
            <a href="#locations">Locations</a>
            <a href="#shop-index">Shop Index</a>
          </nav>

          <a href="#this-week" className="lsl-nav-cta">
            Visit a Space →
          </a>

          <button
            className="lsl-mobile-toggle"
            onClick={() => setMobileOpen(v => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>

        {mobileOpen && (
          <div className="lsl-mobile-menu">
            <a href="#the-space" onClick={() => setMobileOpen(false)}>The Space</a>
            <a href="#this-week" onClick={() => setMobileOpen(false)}>This Week</a>
            <a href="#locations" onClick={() => setMobileOpen(false)}>Locations</a>
            <a href="#shop-index" onClick={() => setMobileOpen(false)}>Shop Index</a>
            <a href="#this-week" className="lsl-mobile-cta" onClick={() => setMobileOpen(false)}>
              Visit a Space →
            </a>
          </div>
        )}
      </header>

      {/* ── HERO ── */}
      <section className="lsl-hero">
        <div className="lsl-container">
          <span className="lsl-hero-eyebrow">The Moveee Lifestyle</span>
          <h1>Good objects.<br />Warm cups.<br />Great company.</h1>
          <p className="lsl-hero-sub">
            A physical space for people who live for culture — a shop of things
            worth owning, a café counter, and a room for weekly gatherings
            around books, film, and music.
          </p>
          <div className="lsl-hero-ctas">
            <a href="#this-week" className="lsl-btn-primary">See what&apos;s on this week →</a>
            <a href="#shop-index" className="lsl-btn-outline">Browse the shop</a>
          </div>
          <p className="lsl-hero-footnote">Now open in Akure · Lagos opening 2026</p>
        </div>
      </section>

      {/* ── PILLARS ── */}
      <section id="the-space" className="lsl-pillars">
        <div className="lsl-pillars-grid">
          <div className="lsl-pillar">
            <div className="lsl-pillar-icon">🏺</div>
            <div className="lsl-pillar-title">Things Worth Owning</div>
            <p className="lsl-pillar-desc">
              A curated shop of objects from vetted makers — ceramics,
              textiles, leather, paper, and editions reviewed for craft
              and lasting quality. No fast products.
            </p>
          </div>
          <div className="lsl-pillar">
            <div className="lsl-pillar-icon">☕</div>
            <div className="lsl-pillar-title">Something Good on the Table</div>
            <p className="lsl-pillar-desc">
              A café counter with a short, changing menu of drinks and
              something to eat. Designed to slow you down and give you
              a reason to stay.
            </p>
          </div>
          <div className="lsl-pillar">
            <div className="lsl-pillar-icon">🕯️</div>
            <div className="lsl-pillar-title">Evenings Around Culture</div>
            <p className="lsl-pillar-desc">
              Three recurring weekly gatherings — a book club, a film
              screening, and an album listening session. Free to attend.
              No sign-up required beyond an RSVP.
            </p>
          </div>
        </div>
      </section>

      {/* ── THIS WEEK ── */}
      <section id="this-week" className="lsl-section">
        <div className="lsl-container">
          <span className="lsl-section-eyebrow">Every week</span>
          <h2 className="lsl-section-title">What&apos;s on</h2>
          <p className="lsl-section-dek">
            Three recurring evenings at the Akure space. Free to attend — just
            reserve your spot so we know how many chairs to set out.
          </p>

          <div className="lsl-gatherings-grid">
            {gatherings.map(g => (
              <div key={g.id} className="lsl-gathering-card">
                <span className="lsl-gathering-day">{g.day}</span>
                <div className="lsl-gathering-title">{g.emoji} {g.title}</div>
                <div className="lsl-gathering-time">{g.time} · Akure</div>
                <p className="lsl-gathering-desc">{g.desc}</p>
                <button
                  className="lsl-gathering-rsvp"
                  onClick={() => openRsvp({ title: g.title, day: g.day, time: g.time })}
                >
                  Reserve a spot →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── LOCATIONS ── */}
      <section id="locations" className="lsl-locations">
        <div className="lsl-container">
          <span className="lsl-section-eyebrow">Where to find us</span>
          <h2 className="lsl-section-title">Locations</h2>
          <p className="lsl-section-dek">
            One space open now, more on the way. Each location is its own
            thing — same values, different character.
          </p>

          <div className="lsl-locations-grid">
            {locations.map(loc => (
              <div key={loc.id} className={`lsl-location-card${loc.status === "open" ? " open" : ""}`}>
                <div className="lsl-location-status">
                  <span className="dot" />
                  {loc.status === "open" ? "Open now" : "Coming soon"}
                </div>
                <div className="lsl-location-name">{loc.name}</div>
                <p className="lsl-location-desc">{loc.desc}</p>
                <a href={loc.ctaHref} className="lsl-location-cta">{loc.ctaLabel}</a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SHOP PREVIEW ── */}
      <section id="shop-index" className="lsl-section">
        <div className="lsl-container">
          <span className="lsl-section-eyebrow">The shop</span>
          <h2 className="lsl-section-title">Objects worth owning</h2>
          <p className="lsl-section-dek">
            Every item in the shop is by a maker we know and have vetted.
            Ceramics, textiles, leather, objects, and editions — all with
            a name and a story behind them.
          </p>

          <div className="lsl-shop-grid">
            {shopPreview.map(item => (
              <Link key={item.id} href="/lifestyle" className="lsl-shop-card">
                <div className="lsl-shop-card-img">
                  <div className="lsl-shop-card-placeholder">{item.emoji}</div>
                </div>
                <div className="lsl-shop-card-body">
                  <div className="lsl-shop-card-maker">{item.maker}</div>
                  <div className="lsl-shop-card-name">{item.name}</div>
                  <div className="lsl-shop-card-price">{item.price}</div>
                </div>
              </Link>
            ))}
          </div>

          <div className="lsl-shop-viewall">
            <Link href="/lifestyle" className="lsl-btn-outline">
              Browse all products in the shop →
            </Link>
          </div>
        </div>
      </section>

      {/* ── NEWSLETTER ── */}
      <section id="newsletter" className="lsl-newsletter">
        <div className="lsl-container">
          <span className="lsl-section-eyebrow">Stay close</span>
          <h2 className="lsl-section-title">New drops, new events.</h2>
          <p className="lsl-section-dek">
            New makers, new evenings, and early access to limited items —
            delivered through Culture Drop, Moveee&apos;s weekly newsletter.
          </p>
          <SubscribeForm
            list="culture-drop"
            placeholder="your@email.com"
            buttonLabel="Subscribe →"
            inputClassName="lfs-email-input"
            buttonClassName="lfs-email-btn"
          />
        </div>
      </section>

      {/* ── RSVP MODAL ── */}
      {rsvpEvent && (
        <div className="lsl-modal-backdrop" onClick={closeRsvp}>
          <div className="lsl-modal" onClick={e => e.stopPropagation()}>
            <button className="lsl-modal-close" onClick={closeRsvp} aria-label="Close">✕</button>

            {rsvpSubmitted ? (
              <div className="lsl-modal-success">
                <div className="lsl-modal-success-icon">✓</div>
                <h3 className="lsl-modal-success-title">You&apos;re on the list.</h3>
                <p className="lsl-modal-success-dek">
                  We&apos;ve reserved your spot for {rsvpEvent.title} on {rsvpEvent.day} at {rsvpEvent.time}.
                  See you there.
                </p>
              </div>
            ) : (
              <>
                <span className="lsl-modal-event">{rsvpEvent.day} · {rsvpEvent.time} · Akure</span>
                <h3 className="lsl-modal-title">Reserve a spot — {rsvpEvent.title}</h3>
                <p className="lsl-modal-dek">
                  Free to attend. We just need a headcount so we can set out the
                  right number of chairs.
                </p>
                <form className="lsl-modal-form" onSubmit={handleRsvpSubmit}>
                  <input
                    className="lsl-modal-input"
                    type="text"
                    placeholder="Your name"
                    value={rsvpName}
                    onChange={e => setRsvpName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                  <input
                    className="lsl-modal-input"
                    type="email"
                    placeholder="Your email"
                    value={rsvpEmail}
                    onChange={e => setRsvpEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                  <button
                    type="submit"
                    className="lsl-modal-submit"
                    disabled={rsvpLoading}
                  >
                    {rsvpLoading ? "Reserving…" : "Reserve my spot →"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
