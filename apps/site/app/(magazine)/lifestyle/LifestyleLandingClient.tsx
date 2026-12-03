"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SubscribeForm from "@/components/SubscribeForm";
import "./lifestyle-landing.css";

type RSVPContext = string;

interface PreviewProduct {
  slug: string;
  name: string;
  price: string;
  proPrice?: string | null;
  image?: { sourceUrl: string; altText?: string } | null;
  vendorProfile?: { storeName?: string } | null;
  stockStatus?: string;
}

interface Props {
  previewProducts?: PreviewProduct[];
}

export default function LifestyleLandingClient({ previewProducts = [] }: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rsvpContext, setRsvpContext] = useState<RSVPContext | null>(null);
  const [rsvpName, setRsvpName] = useState("");
  const [rsvpContact, setRsvpContact] = useState("");
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);

  function openRsvp(context: RSVPContext) {
    setRsvpContext(context);
    setRsvpName("");
    setRsvpContact("");
    setRsvpSubmitted(false);
  }

  function closeRsvp() {
    setRsvpContext(null);
  }

  async function handleRsvpSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRsvpLoading(true);
    const contact = rsvpContact.trim();
    const isEmail = contact.includes("@");
    if (isEmail) {
      try {
        await fetch("/api/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: contact,
            list: "culture-drop",
            source: `lifestyle-rsvp-${rsvpContext ?? "event"}`,
          }),
        });
      } catch {
        // best-effort
      }
    }
    setRsvpSubmitted(true);
    setRsvpLoading(false);
    setTimeout(() => {
      closeRsvp();
    }, 1800);
  }

  return (
    <div className="lsl-root">

      {/* ── NAV ── */}
      <header className="lsl-nav">
        <div className="lsl-nav-inner">
          <a href="#" className="lsl-nav-logo">
            <Image src="/logo-lifestyle-black.png" alt="The Moveee Lifestyle" width={140} height={47} priority />
          </a>

          <nav className="lsl-nav-links">
            <a href="#about">The Space</a>
            <a href="#gatherings">This Week</a>
            <a href="#locations">Locations</a>
            <a href="#shop">Shop Index</a>
          </nav>

          <div className="lsl-nav-right">
            <a href="#locations" className="lsl-nav-cta">Visit a Space</a>
            <button
              className="lsl-mobile-btn"
              aria-label="Toggle Menu"
              onClick={() => setMobileOpen(v => !v)}
            >
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lsl-mobile-menu">
            <a href="#about" onClick={() => setMobileOpen(false)}>The Space</a>
            <a href="#gatherings" onClick={() => setMobileOpen(false)}>This Week</a>
            <a href="#locations" onClick={() => setMobileOpen(false)}>Locations</a>
            <a href="#shop" onClick={() => setMobileOpen(false)}>Shop Index</a>
            <a href="#locations" className="lsl-mobile-cta" onClick={() => setMobileOpen(false)}>
              Visit a Space
            </a>
          </div>
        )}
      </header>

      <main>
        {/* ── HERO ── */}
        <section className="lsl-hero">
          <div className="lsl-container lsl-hero-grid">
            <div className="lsl-hero-text">
              <h1>Good objects. Warm cups. Great company.</h1>
              <p>
                The Moveee Lifestyle is a home for everyday craft and shared culture. Drop in for a quiet morning parfait, pick up something made to last, or pull up a chair for an evening of films, books, and music with people who care about the same things you do.
              </p>
              <div className="lsl-hero-ctas">
                <a href="#locations" className="lsl-btn-primary">Visit a Space</a>
                <a href="#shop" className="lsl-btn-secondary">Browse the Shop</a>
              </div>
            </div>
            <div className="lsl-hero-visual">
              <div className="lsl-hero-img-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1000&q=80"
                  alt="Warm sunlit seating, books, and ceramic cups inside The Moveee Lifestyle"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── ABOUT / ESSENCE ── */}
        <section id="about" className="lsl-about">
          <div className="lsl-container">
            <div className="lsl-about-intro">
              <h2>Built for how we actually like to spend our time.</h2>
              <div className="lsl-about-body">
                <p>
                  Some places feel like a store where you are afraid to touch anything. Others feel like an event you have to dress up for. We wanted something simpler: a neighborhood room that feels good to be in at two in the afternoon and just as alive at eight at night.
                </p>
                <p>
                  Every object on our shelves is chosen with care. Every cup across the counter is made to slow your day down. And every week, the room opens up for screenings, listening sessions, book discussions, and easy conversations that turn strangers into regulars.
                </p>
              </div>
            </div>

            <div className="lsl-pillars">
              <article className="lsl-pillar-card">
                <div className="lsl-pillar-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=800&q=80"
                    alt="Handcrafted clay vessels and everyday objects"
                  />
                </div>
                <h3>Things Worth Owning</h3>
                <p>
                  Small-batch homeware, books, prints, and everyday objects sourced from makers across the continent. Nothing mass-produced, nothing disposable—just pieces that earn their place in your home.
                </p>
              </article>

              <article className="lsl-pillar-card">
                <div className="lsl-pillar-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80"
                    alt="Fresh yogurt parfait with fruit and warm coffee"
                  />
                </div>
                <h3>Something Good on the Table</h3>
                <p>
                  Thick yogurt parfaits, warm coffee and tea, and simple bites made fresh throughout the day. Come by to read, catch up with a friend, or take a quiet breather between errands.
                </p>
              </article>

              <article className="lsl-pillar-card">
                <div className="lsl-pillar-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80"
                    alt="Evening gathering with music listening and conversation"
                  />
                </div>
                <h3>Evenings Around Culture</h3>
                <p>
                  Weekly film screenings, album listening nights, book clubs, and open mics. No velvet ropes or stiff lectures—just a good sound system, thoughtful programming, and a room full of curious people.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── GATHERINGS ── */}
        <section id="gatherings" className="lsl-gatherings">
          <div className="lsl-container">
            <div className="lsl-gatherings-header">
              <div className="lsl-gatherings-intro">
                <h2>In the room this week</h2>
                <p>Doors open at 9:00 AM every day for parfaits, coffee, and browsing. In the evenings, we rearrange the chairs.</p>
              </div>
              <button className="lsl-btn-outline" onClick={() => openRsvp("Weekly Pass — Akure")}>
                Reserve a Seat
              </button>
            </div>

            <div className="lsl-event-list">
              <div className="lsl-event-row">
                <div className="lsl-event-info">
                  <span className="lsl-event-time">Wednesdays · 6 PM</span>
                  <div>
                    <h3>Midweek Book Club &amp; Reading Hour</h3>
                    <p>Bring whatever you are reading for forty minutes of quiet pages, followed by an open discussion on this month&apos;s pick.</p>
                  </div>
                </div>
                <button className="lsl-save-spot" onClick={() => openRsvp("Midweek Book Club")}>Save Spot</button>
              </div>

              <div className="lsl-event-row">
                <div className="lsl-event-info">
                  <span className="lsl-event-time">Fridays · 7 PM</span>
                  <div>
                    <h3>Neighborhood Film Screening</h3>
                    <p>Independent African cinema, classic shorts, and documentaries projected on the back wall with warm drinks and conversation after.</p>
                  </div>
                </div>
                <button className="lsl-save-spot" onClick={() => openRsvp("Neighborhood Film Screening")}>Save Spot</button>
              </div>

              <div className="lsl-event-row">
                <div className="lsl-event-info">
                  <span className="lsl-event-time">Sundays · 5 PM</span>
                  <div>
                    <h3>Album Listening &amp; Open Mic Evening</h3>
                    <p>Uninterrupted front-to-back record playback followed by acoustic sets, poetry, and stories from local voices.</p>
                  </div>
                </div>
                <button className="lsl-save-spot" onClick={() => openRsvp("Album Listening & Open Mic")}>Save Spot</button>
              </div>
            </div>
          </div>
        </section>

        {/* ── LOCATIONS ── */}
        <section id="locations" className="lsl-locations">
          <div className="lsl-container">
            <div className="lsl-locations-intro">
              <h2>One spirit, city by city.</h2>
              <p>
                We are building physical rooms across cities where culture feels close, unhurried, and genuinely welcoming. Each space carries the rhythm of its neighborhood while staying rooted in the same simple promise: good taste, warm hospitality, and open doors.
              </p>
            </div>

            <div className="lsl-locations-grid">
              <div className="lsl-location-card lsl-location-flagship">
                <div className="lsl-location-top">
                  <div className="lsl-location-name-row">
                    <h3>Akure</h3>
                    <span className="lsl-location-badge lsl-badge-open">Now Open</span>
                  </div>
                  <p className="lsl-location-address">39b Oba Adesida Road, Akure</p>
                  <p className="lsl-location-desc">Open Monday to Sunday, 9:00 AM – 9:30 PM. Walk in for parfaits, coffee, handcrafted homeware, and our weekly evening gatherings.</p>
                </div>
                <div className="lsl-location-actions">
                  <a
                    href="https://maps.google.com/?q=39b+Oba+Adesida+Road+Akure"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lsl-location-btn-primary"
                  >
                    Get Directions
                  </a>
                  <button className="lsl-location-btn-ghost" onClick={() => openRsvp("Akure Space Visit")}>
                    See Hours &amp; Host Info
                  </button>
                </div>
              </div>

              <div className="lsl-location-card lsl-location-next">
                <div className="lsl-location-top">
                  <div className="lsl-location-name-row">
                    <h3>Next Cities</h3>
                    <span className="lsl-location-badge lsl-badge-progress">In Progress</span>
                  </div>
                  <p className="lsl-location-address">Lagos · Ibadan · Abuja</p>
                  <p className="lsl-location-desc">We are scouting neighborhood spaces and meeting local curators, bakers, and hosts. Want to bring The Moveee Lifestyle to your street or collaborate on a pop-up?</p>
                </div>
                <div className="lsl-location-actions">
                  <button className="lsl-location-btn-outline" onClick={() => openRsvp("City Partnership / Pop-Up Inquiry")}>
                    Get in Touch
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── SHOP PREVIEW ── */}
        <section id="shop" className="lsl-shop">
          <div className="lsl-container">
            <div className="lsl-shop-header">
              <div className="lsl-shop-intro">
                <h2>Can&apos;t make it to the room today?</h2>
                <p>Explore our curated index of homeware, objects, and editions online—shipped straight to your door, with 10% off for Moveee Pro members.</p>
              </div>
              <a href="#newsletter" className="lsl-btn-primary">Explore the Online Index</a>
            </div>

            {previewProducts.length > 0 ? (
              <div className="lsl-product-grid">
                {previewProducts.map((p, i) => {
                  const vendor = p.vendorProfile?.storeName;
                  const outOfStock = p.stockStatus === "OUT_OF_STOCK";
                  const displayPrice = p.proPrice ? `Pro ${p.proPrice}` : p.price;
                  return (
                    <Link
                      key={p.slug}
                      href={`/lifestyle/${p.slug}`}
                      className={`lsl-product-card${i === previewProducts.length - 1 && previewProducts.length % 2 === 1 ? " lsl-product-card-wide" : ""}`}
                      style={{ textDecoration: "none", color: "inherit" }}
                    >
                      <div className="lsl-product-img">
                        {p.image?.sourceUrl ? (
                          <Image
                            src={p.image.sourceUrl}
                            alt={p.image.altText || p.name}
                            fill
                            style={{ objectFit: "cover" }}
                            sizes="(max-width: 600px) 100vw, 400px"
                          />
                        ) : (
                          <div style={{ width: "100%", height: "100%", background: "var(--paper-deep)" }} />
                        )}
                        {outOfStock && (
                          <div style={{ position: "absolute", inset: 0, background: "rgba(20,17,13,0.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <span style={{ color: "#fff", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>Sold Out</span>
                          </div>
                        )}
                      </div>
                      <div className="lsl-product-info">
                        <div>
                          <h3>{p.name}</h3>
                          {vendor && <p>{vendor}</p>}
                        </div>
                        <span>{outOfStock ? "Sold out" : displayPrice}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>

        {/* ── NEWSLETTER ── */}
        <section id="newsletter" className="lsl-newsletter">
          <div className="lsl-newsletter-inner">
            <h2>Pull up a chair.</h2>
            <p>Get weekly notes on what is screening, what we are reading, new arrivals on the shelves, and what is happening in the room this week.</p>
            <SubscribeForm
              list="culture-drop"
              placeholder="you@example.com"
              buttonLabel="Join the List"
              inputClassName="lsl-email-input"
              buttonClassName="lsl-email-btn"
            />
          </div>
        </section>
      </main>

      {/* ── FOOTER ── */}
      <footer className="lsl-footer">
        <div className="lsl-container lsl-footer-inner">
          <div className="lsl-footer-brand">
            <Image src="/logo-lifestyle-black.png" alt="The Moveee Lifestyle" width={120} height={40} className="lsl-footer-logo-img" />
            <p className="lsl-footer-address">39b Oba Adesida Road, Akure · Part of The Moveee</p>
          </div>
          <nav className="lsl-footer-links">
            <a href="https://instagram.com/moveeelifestyle" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href="#locations">Locations</a>
            <a href="#gatherings">Schedule</a>
            <a href="#shop">Shop Index</a>
          </nav>
        </div>
      </footer>

      {/* ── RSVP MODAL ── */}
      {rsvpContext && (
        <div className="lsl-modal-backdrop" onClick={closeRsvp}>
          <div className="lsl-modal" onClick={e => e.stopPropagation()}>
            <div className="lsl-modal-head">
              <div>
                <h3>{rsvpContext}</h3>
                <p>Leave your details and we will keep a seat warm for you.</p>
              </div>
              <button className="lsl-modal-close" onClick={closeRsvp} aria-label="Close modal">
                <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {rsvpSubmitted ? (
              <p className="lsl-modal-feedback">
                Received. We have noted your spot and will reach out shortly.
              </p>
            ) : (
              <form className="lsl-modal-form" onSubmit={handleRsvpSubmit}>
                <div>
                  <label htmlFor="guest-name">Your Name</label>
                  <input
                    id="guest-name"
                    type="text"
                    required
                    placeholder="Tunde Adeyemi"
                    value={rsvpName}
                    onChange={e => setRsvpName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label htmlFor="guest-contact">Email or Phone</label>
                  <input
                    id="guest-contact"
                    type="text"
                    required
                    placeholder="tunde@example.com"
                    value={rsvpContact}
                    onChange={e => setRsvpContact(e.target.value)}
                  />
                </div>
                <button type="submit" disabled={rsvpLoading}>
                  {rsvpLoading ? "Confirming…" : "Confirm"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
