"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ArrowRight, ArrowUpRight, CalendarCheck, Disc3, Sparkles,
  Home, Users, ShieldCheck, Accessibility, MapPin, Search,
  ChevronDown, CheckCircle2, Menu, X, CheckCircle,
} from "lucide-react";
import "./stoop.css";

const stoopGroups = [
  { id: 1, name: "Maple Street Books & Tea", neighborhood: "Northside / Maple District", day: "Tuesday", time: "6:30 PM", venueType: "Host's Living Room", spotsFilled: 7, capacity: 10, stepFree: true, vibe: "Fiction, essays, herbal tea, quiet conversation" },
  { id: 2, name: "Corner Bakery Film Club", neighborhood: "Old Town Square", day: "Wednesday", time: "7:00 PM", venueType: "Local Café", spotsFilled: 9, capacity: 12, stepFree: true, vibe: "World cinema, indie releases, pastries" },
  { id: 3, name: "Oakwood Vinyl & Supper", neighborhood: "Oakwood Heights", day: "Thursday", time: "7:30 PM", venueType: "Shared Studio", spotsFilled: 8, capacity: 10, stepFree: true, vibe: "Bringing records on repeat & potluck dishes" },
  { id: 4, name: "Sunday Morning Market Walkers", neighborhood: "Riverside Park", day: "Sunday", time: "10:00 AM", venueType: "Outdoor / Café Patio", spotsFilled: 5, capacity: 8, stepFree: true, vibe: "Coffee, farmers market browsing, art zines" },
  { id: 5, name: "East End Architecture & Sketch", neighborhood: "East Quarter", day: "Thursday", time: "6:00 PM", venueType: "Host's Courtyard", spotsFilled: 4, capacity: 8, stepFree: false, vibe: "Urban design, photography, local history" },
  { id: 6, name: "New Stoop: Westside Cooking", neighborhood: "Westside Gardens", day: "Tuesday", time: "7:00 PM", venueType: "Host's Kitchen", spotsFilled: 3, capacity: 8, stepFree: true, vibe: "Needs 1 more neighbor to unlock!" },
];

const faqs = [
  { q: "Does it cost anything?", a: "No. Stoop is completely free and open to everyone. There are no membership fees or hidden charges to join or host a group." },
  { q: "Do I have to host?", a: "No. Most members never host. People host simply because they offer to, and they can hand hosting duties over to another member at any time." },
  { q: "Will people see my home address?", a: "Only if you host, and only if you choose to share it. By default, people browsing the directory see the general neighborhood area, never the street address." },
  { q: "What if there is no group near me?", a: "You can create one in seconds. A new group stays closed and private until at least four neighbors join, ensuring a great dynamic from your very first meetup." },
  { q: "Do I have to go every week?", a: "No. Life happens — go when you can. Missing a week changes nothing, and your spot in the group's chat and future outings remains waiting for you." },
  { q: "What happens between meetings?", a: "Each Stoop has its own dedicated space in the app where members share links, book recommendations, recipes, and organise weekend outings until the next weekly meetup." },
];

type ModalType = "join" | "start-group" | "signin" | null;

export default function StoopPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modal, setModal] = useState<{ type: ModalType; group?: string }>({ type: null });
  const [openFaqs, setOpenFaqs] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [dayFilter, setDayFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3500);
  }, []);

  function openModal(type: ModalType, group?: string) {
    setModal({ type, group });
  }

  function closeModal() {
    setModal({ type: null });
  }

  function toggleFaq(i: number) {
    setOpenFaqs(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  function handleModalSubmit(e: React.FormEvent, msg: string) {
    e.preventDefault();
    closeModal();
    showToast(msg);
  }

  const filtered = stoopGroups.filter(g => {
    const q = search.toLowerCase();
    const matchText = !q || g.name.toLowerCase().includes(q) || g.neighborhood.toLowerCase().includes(q) || g.vibe.toLowerCase().includes(q);
    const matchDay = dayFilter === "all" || g.day === dayFilter;
    return matchText && matchDay;
  });

  // Close mobile menu on nav click
  useEffect(() => {
    const links = document.querySelectorAll(".stp-mobile-link");
    const close = () => setMobileOpen(false);
    links.forEach(l => l.addEventListener("click", close));
    return () => links.forEach(l => l.removeEventListener("click", close));
  }, [mobileOpen]);

  return (
    <div className="stp2-root">
      {/* ── NAV ── */}
      <header className="stp2-nav">
        <div className="stp2-nav-inner">
          <a href="#" className="stp2-logo">
            <span className="stp2-logo-mark">s.</span>
            <span className="stp2-logo-name">Stoop</span>
          </a>

          <nav className="stp2-nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#explore">Find a group</a>
            <a href="#hosting">Hosting</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="stp2-nav-actions">
            <button className="stp2-btn-ghost" onClick={() => openModal("signin")}>Sign in</button>
            <button className="stp2-btn-dark" onClick={() => openModal("start-group")}>Get Started</button>
          </div>

          <button className="stp2-mobile-toggle" onClick={() => setMobileOpen(v => !v)} aria-label="Menu">
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="stp2-mobile-menu">
            <a href="#how-it-works" className="stp-mobile-link">How it works</a>
            <a href="#explore" className="stp-mobile-link">Find a group</a>
            <a href="#hosting" className="stp-mobile-link">Hosting</a>
            <a href="#faq" className="stp-mobile-link">FAQ</a>
            <div className="stp2-mobile-actions">
              <button onClick={() => { openModal("signin"); setMobileOpen(false); }}>Sign in</button>
              <button className="dark" onClick={() => { openModal("start-group"); setMobileOpen(false); }}>Get Started</button>
            </div>
          </div>
        )}
      </header>

      {/* ── HERO ── */}
      <section className="stp2-hero">
        <div className="stp2-container">
          <div className="stp2-hero-grid">
            <div className="stp2-hero-copy">
              <div className="stp2-pill">
                <span className="stp2-pulse" />
                Free to join &bull; 4–12 neighbors per group
              </div>
              <h1 className="stp2-hero-h1">
                A small group of people near you, <em>meeting every week.</em>
              </h1>
              <p className="stp2-hero-p">
                Stoop brings together neighbors to connect in person and engage with culture. No algorithms, no rigid agendas — just good conversation, shared recommendations, and local plans.
              </p>
              <div className="stp2-hero-ctas">
                <a href="#explore" className="stp2-btn-dark stp2-btn-lg">
                  Find a group near you <ArrowRight size={16} />
                </a>
                <button className="stp2-btn-outline stp2-btn-lg" onClick={() => openModal("start-group")}>
                  Start a Stoop
                </button>
              </div>
              <div className="stp2-hero-checks">
                <span><CheckCircle2 size={16} className="stp2-check-icon" /> 100% Free forever</span>
                <span><CheckCircle2 size={16} className="stp2-check-icon" /> Drop in when you can</span>
              </div>
            </div>

            <div className="stp2-hero-visual">
              <div className="stp2-hero-card-wrap">
                <img
                  src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80"
                  alt="Friends talking and sharing food around a table"
                  className="stp2-hero-img"
                  onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/800x900/E5E1D8/292724?text=Weekly+Neighborhood+Gatherings"; }}
                />
                <div className="stp2-hero-overlay-card">
                  <div>
                    <div className="stp2-overlay-eyebrow">Every Thursday &bull; 7:00 PM</div>
                    <div className="stp2-overlay-name">Oakwood Vinyl &amp; Supper Stoop</div>
                    <div className="stp2-overlay-meta">8 of 10 spots filled &bull; Step-free access</div>
                  </div>
                  <div className="stp2-avatars">
                    <span className="stp2-av stp2-av-olive">AM</span>
                    <span className="stp2-av stp2-av-terra">JK</span>
                    <span className="stp2-av stp2-av-dark">+6</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" className="stp2-how">
        <div className="stp2-container">
          <div className="stp2-how-header">
            <span className="stp2-eyebrow">How it works</span>
            <h2 className="stp2-section-h2">What a week looks like.</h2>
            <p className="stp2-section-sub">Designed to remove the friction of modern socialising. Consistency makes friendships effortless.</p>
          </div>
          <div className="stp2-steps">
            {[
              { n: "01", title: "You turn up.", body: "Same day, same place, every week. Nothing to arrange and no one to chase — you already know where you are going and who will be there.", foot: <><CalendarCheck size={16} /> Zero scheduling fatigue</> },
              { n: "02", title: "You eat, talk and share what you're into.", body: "A record someone has had on repeat. A book, a film, a meal worth cooking. A hidden spot in the city. It is a conversation, not a programme.", foot: <><Disc3 size={16} /> Books, records, food &amp; local gems</> },
              { n: "03", title: "You make plans together.", body: "A gig, an exhibition, a market, a film someone wants to see. Groups keep their own dedicated space in the app so plans carry on between meetings.", foot: <><Sparkles size={16} /> Earn community credits as you participate</> },
            ].map(step => (
              <div key={step.n} className="stp2-step">
                <div>
                  <span className="stp2-step-num">{step.n}</span>
                  <h3 className="stp2-step-h3">{step.title}</h3>
                  <p className="stp2-step-p">{step.body}</p>
                </div>
                <div className="stp2-step-foot">{step.foot}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── EXPLORE ── */}
      <section id="explore" className="stp2-explore">
        <div className="stp2-container">
          <div className="stp2-explore-top">
            <div>
              <span className="stp2-eyebrow">Neighbourhood Directory</span>
              <h2 className="stp2-section-h2">Find a group near you.</h2>
              <p className="stp2-section-sub stp2-section-sub--narrow">Browse active circles in your area or start your own. Exact addresses stay private until you join.</p>
            </div>
            <div className="stp2-filters">
              <div className="stp2-search-wrap">
                <Search size={16} className="stp2-search-icon" />
                <input
                  type="text"
                  placeholder="Search neighbourhood or vibe..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="stp2-search"
                />
              </div>
              <select value={dayFilter} onChange={e => setDayFilter(e.target.value)} className="stp2-select">
                <option value="all">All Days</option>
                <option value="Tuesday">Tuesdays</option>
                <option value="Wednesday">Wednesdays</option>
                <option value="Thursday">Thursdays</option>
                <option value="Sunday">Sundays</option>
              </select>
            </div>
          </div>

          <div className="stp2-groups-grid">
            {filtered.length === 0 ? (
              <div className="stp2-empty-state">
                <p>No matching groups found.</p>
                <button onClick={() => openModal("start-group")}>Start this group yourself →</button>
              </div>
            ) : filtered.map(g => {
              const forming = g.spotsFilled < 4;
              return (
                <div key={g.id} className="stp2-group-card">
                  <div>
                    <div className="stp2-group-card-top">
                      <span className={`stp2-badge ${forming ? "stp2-badge--forming" : "stp2-badge--active"}`}>
                        {forming ? `Forming (${g.spotsFilled}/4 to open)` : `${g.spotsFilled}/${g.capacity} members`}
                      </span>
                      <span className="stp2-group-day">{g.day}s &bull; {g.time}</span>
                    </div>
                    <h3 className="stp2-group-name">{g.name}</h3>
                    <p className="stp2-group-hood">
                      <MapPin size={13} /> {g.neighborhood}
                    </p>
                    <p className="stp2-group-vibe">"{g.vibe}"</p>
                  </div>
                  <div className="stp2-group-card-foot">
                    <div className="stp2-group-meta">
                      <span>{g.venueType}</span>
                      {g.stepFree && <span className="stp2-step-free">Step-free</span>}
                    </div>
                    <button className="stp2-btn-dark stp2-btn-sm" onClick={() => openModal("join", g.name)}>
                      Request Spot
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="stp2-no-group-banner">
            <div>
              <h3>Don't see a Stoop in your immediate area?</h3>
              <p>Start a new group in under two minutes. It stays private until at least 4 neighbors join.</p>
            </div>
            <button className="stp2-btn-dark" onClick={() => openModal("start-group")}>Start a Group</button>
          </div>
        </div>
      </section>

      {/* ── HOSTING ── */}
      <section id="hosting" className="stp2-hosting">
        <div className="stp2-container">
          <div className="stp2-hosting-grid">
            <div className="stp2-hosting-left">
              <span className="stp2-eyebrow stp2-eyebrow--light">Community Led</span>
              <h2 className="stp2-section-h2 stp2-h2-light">One member hosts the group.</h2>
              <p className="stp2-hosting-p">
                Every group has one volunteer host who sets the time, place, and capacity. If a host ever needs to step back, the group simply chooses someone else and carries on.
              </p>
              <button className="stp2-btn-terra" onClick={() => openModal("start-group")}>
                Become a Host <ArrowUpRight size={16} />
              </button>
            </div>
            <div className="stp2-hosting-cards">
              {[
                { icon: <Home size={20} />, title: "Where you meet", body: "Your living room, a neighbourhood café, a shared studio workspace, or a quiet corner park — anywhere comfortable." },
                { icon: <Users size={20} />, title: "How many people", body: "You set the exact capacity — anywhere between 2 and 20 people — based entirely on the space you have available." },
                { icon: <ShieldCheck size={20} />, title: "Your address privacy", body: "People browsing only see your general neighbourhood. Share the exact address with approved members only, or upon request." },
                { icon: <Accessibility size={20} />, title: "Getting in", body: "Clearly note whether the space can be reached without steps or stairs, ensuring no neighbour arrives to an unexpected barrier." },
              ].map(card => (
                <div key={card.title} className="stp2-hosting-card">
                  <div className="stp2-hosting-icon">{card.icon}</div>
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="stp2-faq">
        <div className="stp2-container stp2-container--narrow">
          <div className="stp2-faq-header">
            <span className="stp2-eyebrow">Common Questions</span>
            <h2 className="stp2-section-h2">Questions people ask.</h2>
          </div>
          <div className="stp2-faq-list">
            {faqs.map((f, i) => (
              <div key={i} className="stp2-faq-item">
                <button className="stp2-faq-toggle" onClick={() => toggleFaq(i)}>
                  <span>{f.q}</span>
                  <ChevronDown size={20} className={`stp2-chevron${openFaqs.has(i) ? " stp2-chevron--open" : ""}`} />
                </button>
                {openFaqs.has(i) && <div className="stp2-faq-body">{f.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── BOTTOM CTA ── */}
      <section className="stp2-cta-section">
        <div className="stp2-container">
          <div className="stp2-cta-box">
            <div>
              <h2 className="stp2-cta-h2">Stay close to culture.</h2>
              <p className="stp2-cta-p">Get our weekly dispatch featuring neighbourhood notes, member reading lists, and new Stoops opening in your city.</p>
            </div>
            <form className="stp2-newsletter-form" onSubmit={e => { e.preventDefault(); (e.target as HTMLFormElement).reset(); showToast("Subscribed to the weekly Stoop dispatch!"); }}>
              <input type="email" required placeholder="Enter your email address" className="stp2-email-input" />
              <button type="submit" className="stp2-btn-dark">Subscribe</button>
            </form>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="stp2-footer">
        <div className="stp2-container">
          <div className="stp2-footer-inner">
            <div>
              <div className="stp2-footer-brand">stoop.</div>
              <p className="stp2-footer-tagline">Neighbourhood culture circles. Free and open to all.</p>
            </div>
            <nav className="stp2-footer-links">
              <a href="#how-it-works">How it works</a>
              <a href="#explore">Directory</a>
              <a href="#hosting">Hosting</a>
              <a href="#faq">FAQ</a>
              <a href="/legal/privacy">Privacy</a>
              <a href="/legal/terms">Terms</a>
            </nav>
            <div className="stp2-footer-copy">&copy; 2026 Moveee. All rights reserved.</div>
          </div>
        </div>
      </footer>

      {/* ── MODAL ── */}
      {modal.type && (
        <div className="stp2-modal-overlay" onClick={e => e.target === e.currentTarget && closeModal()}>
          <div className="stp2-modal">
            <button className="stp2-modal-close" onClick={closeModal}><X size={20} /></button>

            {modal.type === "join" && (
              <>
                <span className="stp2-eyebrow">Free Membership</span>
                <h3 className="stp2-modal-h3">Join {modal.group}</h3>
                <p className="stp2-modal-p">Once approved by the host, you'll receive the exact meeting address and access to the group's weekly chat.</p>
                <form className="stp2-modal-form" onSubmit={e => handleModalSubmit(e, "Request sent! The host will share the address shortly.")}>
                  <label>Your Name<input type="text" required placeholder="Alex Rivera" /></label>
                  <label>Email Address<input type="email" required placeholder="alex@example.com" /></label>
                  <label>What have you been reading, watching, or listening to lately?<textarea rows={2} required placeholder="Say hello to the group..." /></label>
                  <button type="submit" className="stp2-btn-dark stp2-btn-full">Send Join Request</button>
                </form>
              </>
            )}

            {modal.type === "start-group" && (
              <>
                <span className="stp2-eyebrow">Host a Stoop</span>
                <h3 className="stp2-modal-h3">Start a group near you</h3>
                <p className="stp2-modal-p">Your exact address stays hidden by default. Your group opens as soon as 4 neighbours join.</p>
                <form className="stp2-modal-form" onSubmit={e => handleModalSubmit(e, "Your Stoop has been created! Share your link to reach 4 members.")}>
                  <label>Group Name<input type="text" required placeholder="e.g. Cedar Park Sunday Coffee" /></label>
                  <div className="stp2-form-row">
                    <label>Neighbourhood<input type="text" required placeholder="e.g. Downtown" /></label>
                    <label>Max Capacity (2–20)<input type="number" min={2} max={20} defaultValue={8} required /></label>
                  </div>
                  <label className="stp2-checkbox-label">
                    <input type="checkbox" /> This space has step-free access
                  </label>
                  <button type="submit" className="stp2-btn-dark stp2-btn-full">Create Stoop</button>
                </form>
              </>
            )}

            {modal.type === "signin" && (
              <>
                <h3 className="stp2-modal-h3">Welcome back</h3>
                <p className="stp2-modal-p">Sign in to view your weekly Stoop and group plans.</p>
                <form className="stp2-modal-form" onSubmit={e => handleModalSubmit(e, "Magic sign-in link sent to your email!")}>
                  <label>Email Address<input type="email" required placeholder="you@example.com" /></label>
                  <button type="submit" className="stp2-btn-dark stp2-btn-full">Continue with Email</button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── TOAST ── */}
      <div className={`stp2-toast${toastVisible ? " stp2-toast--visible" : ""}`}>
        <CheckCircle size={16} className="stp2-toast-icon" />
        <span>{toast}</span>
      </div>
    </div>
  );
}
