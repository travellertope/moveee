"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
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

type ModalType = "join" | "start-group" | "auth" | null;

export default function StoopPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [modal, setModal] = useState<{ type: ModalType; group?: string }>({ type: null });
  const [openFaqs, setOpenFaqs] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [dayFilter, setDayFilter] = useState("all");
  const [toast, setToast] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  // OTP auth state
  const [otpStep, setOtpStep] = useState<"email" | "code">("email");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);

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
    setOtpStep("email");
    setOtpEmail("");
    setOtpCode("");
    setOtpError("");
    setPendingUrl(null);
  }

  function openAuthModal(afterUrl?: string) {
    setPendingUrl(afterUrl ?? null);
    setOtpStep("email");
    setOtpEmail("");
    setOtpCode("");
    setOtpError("");
    setModal({ type: "auth" });
  }

  function toggleFaq(i: number) {
    setOpenFaqs(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  }

  async function handleOtpRequest(e: React.FormEvent) {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/magic-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as any).message ?? "Failed to send code. Try again.");
      }
      setOtpStep("code");
    } catch (err: any) {
      setOtpError(err.message ?? "Something went wrong.");
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const result = await signIn("credentials", {
        otpEmail: otpEmail.trim(),
        otpCode: otpCode.trim(),
        redirect: false,
      });
      if (result?.error || !result?.ok) {
        throw new Error("That code didn't match. Check your email and try again.");
      }
      if (pendingUrl) {
        router.push(pendingUrl);
      } else {
        closeModal();
        showToast("You're in! Welcome to Stoop.");
      }
    } catch (err: any) {
      setOtpError(err.message ?? "Sign-in failed. Try again.");
    } finally {
      setOtpLoading(false);
    }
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-black.png" alt="Moveee" className="stp2-logo-img" />
          </a>

          <nav className="stp2-nav-links">
            <a href="#how-it-works">How it works</a>
            <a href="#explore">Find a group</a>
            <a href="#hosting">Hosting</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="stp2-nav-actions">
            <button className="stp2-btn-ghost" onClick={() => session ? router.push("/stoop") : openAuthModal()}>Sign in</button>
            {session ? (
              <button className="stp2-btn-dark" onClick={() => router.push("/stoop")}>Find Your Stoop</button>
            ) : (
              <button className="stp2-btn-dark" onClick={() => openAuthModal("/stoop")}>Get Started</button>
            )}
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
              <button onClick={() => { setMobileOpen(false); session ? router.push("/stoop") : openAuthModal(); }}>Sign in</button>
              {session ? (
                <button className="dark" onClick={() => { setMobileOpen(false); router.push("/stoop"); }}>Find Your Stoop</button>
              ) : (
                <button className="dark" onClick={() => { setMobileOpen(false); openAuthModal("/stoop"); }}>Get Started</button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ── HERO ── */}
      <section className="stp2-hero">
        <div className="stp2-container">
          <div className="stp2-hero-grid">
            <div className="stp2-hero-copy">
              <h1 className="stp2-hero-h1">
                A small group of culture lovers near you, <em>meeting every week.</em>
              </h1>
              <p className="stp2-hero-p">
                Stoop brings together neighbors to connect in person and engage with culture. No algorithms, no rigid agendas — just good conversation, shared recommendations, and local plans.
              </p>
              <div className="stp2-hero-ctas">
                <a href="#explore" className="stp2-btn-dark stp2-btn-lg">
                  Find a group near you <ArrowRight size={16} />
                </a>
                <button className="stp2-btn-outline stp2-btn-lg" onClick={() => session ? router.push("/cluster/create") : openModal("start-group")}>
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
                <button onClick={() => session ? router.push("/cluster/create") : openModal("start-group")}>Start this group yourself →</button>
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
                    <button className="stp2-btn-dark stp2-btn-sm" onClick={() => session ? router.push("/stoop") : openModal("join", g.name)}>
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
            <button className="stp2-btn-dark" onClick={() => session ? router.push("/cluster/create") : openModal("start-group")}>Start a Stoop</button>
          </div>
        </div>
      </section>

      {/* ── HOSTING ── */}
      <section id="hosting" className="stp2-hosting">
        <div className="stp2-container">
          <div className="stp2-hosting-grid">
            <div className="stp2-hosting-left">
              <h2 className="stp2-section-h2 stp2-h2-light">One member hosts the group.</h2>
              <p className="stp2-hosting-p">
                Every group has one volunteer host who sets the time, place, and capacity. If a host ever needs to step back, the group simply chooses someone else and carries on.
              </p>
              <button className="stp2-btn-terra" onClick={() => session ? router.push("/cluster/create") : openModal("start-group")}>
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
                <h3 className="stp2-modal-h3">Join {modal.group}</h3>
                <p className="stp2-modal-p">Once a host approves your request you'll get the exact meeting address and access to the group's weekly space in the app.</p>
                <button
                  className="stp2-btn-dark stp2-btn-full"
                  style={{ marginTop: 20 }}
                  onClick={() => openAuthModal("/stoop")}
                >
                  Sign in to continue <ArrowRight size={16} />
                </button>
              </>
            )}

            {modal.type === "start-group" && (
              <>
                <h3 className="stp2-modal-h3">Start a Stoop near you</h3>
                <p className="stp2-modal-p">You'll walk through a quick setup — your group name, meeting day, neighbourhood, and capacity. Your exact address stays hidden unless you choose to share it.</p>
                <p className="stp2-modal-p" style={{ marginTop: 0 }}>Your group opens once at least 4 neighbours join.</p>
                <button
                  className="stp2-btn-dark stp2-btn-full"
                  style={{ marginTop: 16 }}
                  onClick={() => openAuthModal("/cluster/create")}
                >
                  Sign in to continue <ArrowRight size={16} />
                </button>
              </>
            )}

            {modal.type === "auth" && (
              <>
                <h3 className="stp2-modal-h3">
                  {otpStep === "email" ? "Continue with email" : "Enter your code"}
                </h3>
                {otpStep === "email" ? (
                  <>
                    <p className="stp2-modal-p">Enter your email and we'll send you a 6-digit code. New to Moveee? We'll create your account automatically.</p>
                    <form className="stp2-modal-form" onSubmit={handleOtpRequest}>
                      <label>
                        Email Address
                        <input
                          type="email"
                          required
                          autoFocus
                          placeholder="you@example.com"
                          value={otpEmail}
                          onChange={e => setOtpEmail(e.target.value)}
                          disabled={otpLoading}
                        />
                      </label>
                      {otpError && <p className="stp2-otp-error">{otpError}</p>}
                      <button type="submit" className="stp2-btn-dark stp2-btn-full" disabled={otpLoading}>
                        {otpLoading ? "Sending…" : "Email me a code →"}
                      </button>
                    </form>
                    <div className="stp2-modal-divider"><span>or</span></div>
                    <button
                      type="button"
                      className="stp2-btn-google"
                      onClick={() => signIn("google", { callbackUrl: pendingUrl ?? "/stoop" })}
                    >
                      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                        <path fill="#4285F4" d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z"/>
                        <path fill="#34A853" d="M9 18c2.43 0 4.4673-.8059 5.9564-2.1818l-2.9087-2.2581c-.8059.54-1.8368.8591-3.0477.8591-2.3436 0-4.3282-1.5831-5.0359-3.7104H.9573v2.3318C2.4382 15.9832 5.4818 18 9 18z"/>
                        <path fill="#FBBC05" d="M3.9641 10.71c-.18-.54-.2823-1.1168-.2823-1.71s.1023-1.17.2823-1.71V4.9582H.9573C.3477 6.1731 0 7.5477 0 9s.3477 2.8268.9573 4.0418L3.9641 10.71z"/>
                        <path fill="#EA4335" d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4632.8918 11.43 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.9641 7.29C4.6718 5.1627 6.6564 3.5795 9 3.5795z"/>
                      </svg>
                      Continue with Google
                    </button>
                  </>
                ) : (
                  <>
                    <p className="stp2-modal-p">We sent a 6-digit code to <strong>{otpEmail}</strong>. It's valid for 10 minutes.</p>
                    <form className="stp2-modal-form" onSubmit={handleOtpVerify}>
                      <label>
                        6-digit code
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          required
                          autoFocus
                          placeholder="123456"
                          value={otpCode}
                          onChange={e => setOtpCode(e.target.value.replace(/\D/g, ""))}
                          disabled={otpLoading}
                          className="stp2-otp-input"
                        />
                      </label>
                      {otpError && <p className="stp2-otp-error">{otpError}</p>}
                      <button type="submit" className="stp2-btn-dark stp2-btn-full" disabled={otpLoading}>
                        {otpLoading ? "Signing in…" : "Sign in →"}
                      </button>
                    </form>
                    <button
                      type="button"
                      className="stp2-modal-back"
                      onClick={() => { setOtpStep("email"); setOtpError(""); setOtpCode(""); }}
                    >
                      ← Use a different email
                    </button>
                  </>
                )}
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
