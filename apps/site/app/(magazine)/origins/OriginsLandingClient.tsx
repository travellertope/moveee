"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

/* ── Static data ─────────────────────────────────────────── */

const TOURS = [
  {
    id: "1",
    title: "Calabar Carnival & Cross River Expedition",
    planner: "Tobi Oyelaran",
    dates: "Dec 20–28, 2026",
    location: "Calabar, Cross River",
    price: "₦185,000",
    deposit: "₦46,250",
    type: "Weekend",
    spots: "3 spots left",
    img: "",
  },
  {
    id: "2",
    title: "Oke-Idanre Hills & Akure Heritage Trail",
    planner: "Adaeze Chukwu",
    dates: "Jan 10–12, 2027",
    location: "Ondo / Akure",
    price: "₦68,000",
    deposit: "₦17,000",
    type: "Day Trip",
    spots: "8 spots left",
    img: "",
  },
  {
    id: "3",
    title: "Lagos Island Art Crawl + Lekki Market",
    planner: "Femi Adeyemi",
    dates: "Every 1st Saturday",
    location: "Lagos Island",
    price: "₦22,000",
    deposit: "₦5,500",
    type: "Day Trip",
    spots: "12 spots left",
    img: "",
  },
];

const STAYS = [
  {
    id: "1",
    title: "Lagos Island Loft — Artsy En-Suite",
    location: "Victoria Island, Lagos",
    tier: "mid",
    tierLabel: "Mid-range",
    perks: "Air-con · Fast Wi-Fi · 2 guests",
    price: "₦28,000/night",
    locked: false,
    img: "",
  },
  {
    id: "2",
    title: "Calabar Riverview Guesthouse",
    location: "Calabar, Cross River",
    tier: "budget",
    tierLabel: "Budget",
    perks: "Air-con · Self-catering · 2 guests",
    price: "₦14,500/night",
    locked: false,
    img: "",
  },
  {
    id: "3",
    title: "Abuja Group House — Nomad Special",
    location: "Wuse 2, Abuja",
    tier: "group",
    tierLabel: "Group",
    perks: "Air-con · Full kitchen · 8+ guests",
    price: "₦95,000/night",
    locked: true,
    img: "",
  },
];

const ARTICLES = [
  {
    id: "1",
    tag: "GUIDE",
    tagStyle: "orl-article-tag--guide",
    title: "How to Plan a 10-Day West Africa Trip Without a Travel Agent",
    author: "Chinwe Obi",
    readTime: "8 min read",
    excerpt:
      "From Accra to Dakar, the new wave of independent travel is about knowing the right people, not the right agencies. Here's what actually works.",
    img: "",
  },
  {
    id: "2",
    tag: "MEMOIR",
    tagStyle: "orl-article-tag--memoir",
    title: "My First Time at the Osun-Osogbo Festival — Nothing Could Have Prepared Me",
    author: "Damilola Fashola",
    readTime: "5 min read",
    excerpt:
      "Every year I read about Osogbo and thought “next year.” Then next year finally came, and I realised I had been wildly underprepared.",
    img: "",
  },
  {
    id: "3",
    tag: "BLUEPRINT",
    tagStyle: "orl-article-tag--blueprint",
    title: "The Origins City Insider Playbook: Calabar Edition",
    author: "Origins Editorial",
    readTime: "12 min read",
    excerpt:
      "The guesthouses the locals actually use. The spots that don't make TripAdvisor. The contacts you'll want saved before you land.",
    img: "",
  },
];

const PILLARS = [
  {
    icon: (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    colorClass: "orl-pillar-icon--emerald",
    title: "Vetted by people who travel",
    body: "Every tour and stay on Origins passes a human review by community members who have been there. No bots, no paid placements.",
  },
  {
    icon: (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
      </svg>
    ),
    colorClass: "orl-pillar-icon--brand",
    title: "Travel with your people",
    body: "Origins trips are small-group, culture-led experiences. The people around the table will get the references, share the playlist, and understand the vibe.",
  },
  {
    icon: (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
    colorClass: "orl-pillar-icon--amber",
    title: "Pay as you go",
    body: "Lock in your spot with 25% down. Pay the rest in installments before the trip. No big upfront commitment, no stress.",
  },
  {
    icon: (
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    ),
    colorClass: "orl-pillar-icon--sky",
    title: "The Origins Journal",
    body: "In-depth travel guides, city insider playbooks, and member stories. Practical knowledge, beautifully written.",
  },
];

const FAQS = [
  {
    q: "What is Tour Origins?",
    a: "Tour Origins is a Moveee community for travellers who want curated, group travel experiences within Nigeria and West Africa — plus vetted short-stay accommodation and practical travel journalism. It's not an agency; it's a community run by and for people who actually travel.",
  },
  {
    q: "How does the installment payment work?",
    a: (
      <>
        <p>When you book a tour or stay, you pay a 25% deposit to lock in your spot. The remaining balance goes into your Origins Travel Wallet in instalments before the trip date. Here&apos;s how it typically works:</p>
        <ul>
          <li>Deposit (25%): paid at booking</li>
          <li>Instalment 1 (25%): 60 days before the trip</li>
          <li>Instalment 2 (25%): 30 days before the trip</li>
          <li>Final balance (25%): 14 days before the trip</li>
        </ul>
        <p>Exact schedules vary per trip and are shown at checkout.</p>
      </>
    ),
  },
  {
    q: "What are the Origins membership tiers?",
    a: (
      <>
        <p><strong>Insider (₦900/month):</strong> Community access, the Origins Journal, and early access to new trips.</p>
        <p><strong>City Explorer (₦3,500/month):</strong> Everything in Insider plus the Short-Stay Vault (member-only accommodation), and discounted booking fees on tours.</p>
        <p><strong>All-Access Nomad (₦15,000/month):</strong> Everything in City Explorer plus a dedicated trip concierge, priority spot-holds, and an Origins goodie bag on your first trip.</p>
        <p>All tiers get access to the core community and can book any tour — membership unlocks perks and reduces fees.</p>
      </>
    ),
  },
  {
    q: "Can I join as a tour planner or accommodation host?",
    a: "Yes. If you run vetted group travel experiences or manage quality short-stay accommodation and want to list on Origins, you can apply via the partner application form. We review all applications and get back within 10 business days.",
  },
  {
    q: "Is Origins only for travel within Nigeria?",
    a: "For now, Origins focuses on Nigeria and broader West Africa — Ghana, Senegal, Côte d'Ivoire, Benin, and Togo. We'll be expanding to East and Southern Africa based on community demand. If you want a destination added, tell us in the community.",
  },
];

const NIGERIA_CITIES = [
  "Abeokuta", "Abuja", "Akure", "Asaba", "Awka",
  "Bauchi", "Benin City", "Calabar", "Dutse", "Enugu",
  "Gombe", "Ibadan", "Ilorin", "Jos", "Kaduna",
  "Kano", "Katsina", "Lagos", "Lokoja", "Maiduguri",
  "Makurdi", "Minna", "Onitsha", "Oshogbo", "Owerri",
  "Port Harcourt", "Sokoto", "Umuahia", "Uyo", "Warri",
  "Yenagoa", "Yola", "Zaria",
];

const OTHER_CITIES = [
  "Accra, Ghana", "Dakar, Senegal", "Lomé, Togo",
  "Cotonou, Benin", "Abidjan, Côte d'Ivoire",
];

/* ── Types ───────────────────────────────────────────────── */
type ModalState = "none" | "join" | "policy" | "partner" | "article";
type JoinTier = "insider" | "explorer" | "nomad";
type TourFilter = "All" | "Day Trip" | "Weekend" | "West Africa";
type StayFilter = "All" | "Budget" | "Mid" | "Group";

/* ── Component ───────────────────────────────────────────── */
export default function OriginsLandingClient() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>("none");
  const [modalTab, setModalTab] = useState<"join" | "signin">("join");
  const [joinTier, setJoinTier] = useState<JoinTier>("insider");
  const [yearly, setYearly] = useState(false);
  const [tourFilter, setTourFilter] = useState<TourFilter>("All");
  const [stayFilter, setStayFilter] = useState<StayFilter>("All");
  const [activeArticle, setActiveArticle] = useState<typeof ARTICLES[0] | null>(null);

  /* Join form state */
  const [joinName, setJoinName] = useState("");
  const [joinEmail, setJoinEmail] = useState("");
  const [joinCity, setJoinCity] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [joinSuccess, setJoinSuccess] = useState(false);

  /* Sign-in (magic OTP) state */
  const [siStage, setSiStage] = useState<"email" | "code">("email");
  const [siEmail, setSiEmail] = useState("");
  const [siCode, setSiCode] = useState("");
  const [siLoading, setSiLoading] = useState(false);
  const [siError, setSiError] = useState("");
  const [siNotice, setSiNotice] = useState("");
  const [siResendIn, setSiResendIn] = useState(0);
  const [siSuccess, setSiSuccess] = useState(false);
  const siCodeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (siStage === "code") siCodeRef.current?.focus();
  }, [siStage]);

  useEffect(() => {
    if (siResendIn <= 0) return;
    const t = setTimeout(() => setSiResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [siResendIn]);

  const openJoin = (tier: JoinTier = "insider") => {
    setJoinTier(tier);
    setJoinError("");
    setJoinSuccess(false);
    setModalTab("join");
    setModal("join");
  };
  const closeModal = () => {
    setModal("none");
    setActiveArticle(null);
  };

  function switchTab(tab: "join" | "signin") {
    setModalTab(tab);
    if (tab === "signin") {
      setSiStage("email");
      setSiEmail("");
      setSiCode("");
      setSiError("");
      setSiNotice("");
      setSiSuccess(false);
    } else {
      setJoinError("");
      setJoinSuccess(false);
    }
  }

  async function siRequestCode(addr: string, isResend = false) {
    setSiError("");
    setSiLoading(true);
    try {
      const res = await fetch("/api/auth/magic-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: addr }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSiError(data?.error || "Couldn't send a code — try again.");
        return false;
      }
      setSiResendIn(30);
      if (isResend) setSiNotice("A new code is on its way.");
      return true;
    } catch {
      setSiError("Couldn't reach the server — check your connection.");
      return false;
    } finally {
      setSiLoading(false);
    }
  }

  async function handleSiEmail(e: React.FormEvent) {
    e.preventDefault();
    if (siLoading) return;
    const addr = siEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      setSiError("Enter a valid email address.");
      return;
    }
    setSiNotice("");
    if (await siRequestCode(addr)) setSiStage("code");
  }

  async function handleSiCode(e: React.FormEvent) {
    e.preventDefault();
    if (siLoading) return;
    const entered = siCode.replace(/\D/g, "");
    if (entered.length !== 6) {
      setSiError("Enter the 6-digit code from your email.");
      return;
    }
    setSiError("");
    setSiNotice("");
    setSiLoading(true);

    let token: string;
    try {
      const vRes = await fetch("/api/auth/magic-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: entered, list: "", referral: "" }),
      });
      const vData = await vRes.json().catch(() => ({}));
      if (!vRes.ok) {
        setSiLoading(false);
        const errCode = vData?.code ?? "";
        if (errCode === "code_expired") {
          setSiError("That code has expired. Hit 'Send a new code' to get a fresh one.");
        } else if (errCode === "too_many_attempts") {
          setSiError("Too many incorrect attempts. Request a new code to try again.");
        } else {
          setSiError(vData?.error || "That code didn't work. Check it, or send a new one.");
        }
        return;
      }
      token = vData.token;
    } catch {
      setSiLoading(false);
      setSiError("Couldn't reach the server — check your connection.");
      return;
    }

    const result = await signIn("credentials", {
      otpVerifiedJwt: token,
      redirect: false,
    });
    setSiLoading(false);
    if (result?.error) {
      setSiError("Sign-in failed — try again.");
      return;
    }
    setSiSuccess(true);
    router.refresh();
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinName.trim() || !joinEmail.trim()) return;
    setJoinLoading(true);
    setJoinError("");
    try {
      // Step 1: create / find Moveee account
      const res = await fetch("/api/origins/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: joinName, email: joinEmail, city: joinCity, tier: joinTier }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong");

      // Step 2: start Flutterwave checkout — keep loading while redirecting
      const initRes = await fetch("/api/origins/membership-init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: data.user_id,
          tier: joinTier,
          cycle: yearly ? "yearly" : "monthly",
          currency: "ngn",
          return_path: "/origins/dashboard",
        }),
      });
      const initData = await initRes.json();
      if (!initRes.ok) throw new Error(initData?.error ?? "Couldn't start checkout");

      // Redirect to Flutterwave (don't clear loading — page is navigating)
      window.location.href = initData.checkout_url;
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : "Something went wrong");
      setJoinLoading(false);
    }
  }

  const tierMonthly: Record<JoinTier, string> = {
    insider: "₦900",
    explorer: "₦3,500",
    nomad: "₦15,000",
  };
  const tierYearly: Record<JoinTier, string> = {
    insider: "₦9,000",
    explorer: "₦35,000",
    nomad: "₦145,000",
  };
  const tierLabel: Record<JoinTier, string> = {
    insider: "Insider",
    explorer: "City Explorer",
    nomad: "All-Access Nomad",
  };

  const filteredTours =
    tourFilter === "All" ? TOURS : TOURS.filter((t) => t.type === tourFilter);
  const filteredStays =
    stayFilter === "All"
      ? STAYS
      : STAYS.filter((s) => {
          if (stayFilter === "Budget") return s.tier === "budget";
          if (stayFilter === "Mid") return s.tier === "mid";
          if (stayFilter === "Group") return s.tier === "group";
          return true;
        });

  return (
    <div className="orl-page">
      {/* Google Fonts */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,700;1,9..144,400;1,9..144,700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap"
      />

      {/* ── Nav ── */}
      <nav className="orl-nav">
        <div className="orl-nav-inner">
          <Link href="/origins" className="orl-brand">
            <span className="orl-brand-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                <circle cx="12" cy="9" r="2.5" />
              </svg>
            </span>
            <span>
              <span className="orl-brand-name">Tour Origins</span>
              <span className="orl-brand-sub">by Moveee</span>
            </span>
          </Link>

          <ul className="orl-nav-links">
            <li><a href="#tours">Tours</a></li>
            <li><a href="#stays">Short-Stays</a></li>
            <li><a href="#journal">Journal</a></li>
            <li><a href="#pricing">Membership</a></li>
          </ul>

          <div className="orl-nav-cta">
            <button className="orl-join-btn" onClick={() => openJoin("insider")}>
              <svg viewBox="0 0 20 20" fill="currentColor">
                <path d="M10 2a8 8 0 100 16A8 8 0 0010 2zm3.707 8.707l-4 4a1 1 0 01-1.414 0l-2-2a1 1 0 011.414-1.414L9 12.586l3.293-3.293a1 1 0 011.414 1.414z" />
              </svg>
              Join Origins
            </button>
            <button
              className="orl-hamburger"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="orl-mobile-nav">
            <a href="#tours" onClick={() => setMobileMenuOpen(false)}>Tours</a>
            <a href="#stays" onClick={() => setMobileMenuOpen(false)}>Short-Stays</a>
            <a href="#journal" onClick={() => setMobileMenuOpen(false)}>Journal</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Membership</a>
            <button
              style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: "0.5rem 0", fontWeight: 700, color: "var(--ori-brand-deep)" }}
              onClick={() => { setMobileMenuOpen(false); openJoin("insider"); }}
            >
              Join Origins →
            </button>
          </div>
        )}
      </nav>

      {/* ── Hero ── */}
      <section className="orl-hero">
        <div className="orl-container">
          <div className="orl-hero-grid">
            <div className="orl-hero-copy">
              <div>
                <span className="orl-live-pill">
                  <span className="orl-live-dot" />
                  Now open for 2026–27 season
                </span>
              </div>

              <h1 className="orl-h1">
                Travel Nigeria <em>and beyond</em> — with people who get it
              </h1>

              <p className="orl-hero-lead">
                <strong className="brand">Tour Origins</strong> is the <strong>Moveee</strong> community for culture-first travellers.{" "}
                <strong className="accent">Vetted group trips.</strong> Member-only short-stays. A Travel Wallet that lets you{" "}
                <strong>pay in instalments</strong>. And a magazine full of insider guides written by people who actually live there.
              </p>

              <div className="orl-hero-ctas">
                <button className="orl-primary-cta" onClick={() => openJoin("insider")}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  Join Tour Origins
                </button>
                <a href="#tours" className="orl-secondary-cta">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
                  </svg>
                  Browse Tours
                </a>
              </div>

              <div className="orl-social-proof">
                <div className="orl-avatars">
                  {["A", "K", "F", "T"].map((l, i) => (
                    <div key={i} className="orl-avatar" style={{ background: ["#7a241c","#b38238","#09150e","#f97316"][i], display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: "0.6875rem" }}>
                      {l}
                    </div>
                  ))}
                  <div className="orl-avatar-count">+12</div>
                </div>
                <span>Join 16+ members already on upcoming trips</span>
              </div>
            </div>

            <div className="orl-hero-visual">
              <div className="orl-hero-img-wrap">
                <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #163020 0%, #09150e 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="rgba(249,115,22,0.3)" strokeWidth={1}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                  </svg>
                </div>
                <div className="orl-hero-img-overlay" />
              </div>

              <div className="orl-hero-float-card">
                <div className="orl-float-eyebrow-row">
                  <span className="orl-float-eyebrow">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                    Next departure
                  </span>
                  <span className="orl-float-badge">Filling fast</span>
                </div>
                <div className="orl-float-title">Calabar Carnival &amp; Cross River Expedition</div>
                <div className="orl-float-sub">Dec 20–28 · 9 days · From ₦185,000</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Why Join (dark) ── */}
      <section className="orl-why">
        <div className="orl-container">
          <p className="orl-why-eyebrow">Why Origins?</p>
          <h2 className="orl-why-heading">Built for people who travel differently</h2>
          <p className="orl-why-sub" style={{ textAlign: "center" }}>
            Origins is a community product, not a booking platform. The people recommending trips have done them. The hosts have been vetted by members. Everything is editorially independent.
          </p>
          <div className="orl-pillars">
            {PILLARS.map((p, i) => (
              <div key={i} className="orl-pillar">
                <div className={`orl-pillar-icon ${p.colorClass}`}>{p.icon}</div>
                <h3 className="orl-pillar-title">{p.title}</h3>
                <p className="orl-pillar-body">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Vetted Tours ── */}
      <section className="orl-section" id="tours">
        <div className="orl-container">
          <div className="orl-section-header-row">
            <div>
              <span className="orl-section-eyebrow">
                <svg viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                Upcoming Trips
              </span>
              <h2 className="orl-section-heading">Vetted Origins Tours</h2>
              <p className="orl-section-lead">
                Each experience is planned and led by a community-vetted trip planner. Small groups. Clear itineraries. Zero surprises.
              </p>
            </div>
            <div className="orl-filter-group">
              {(["All", "Day Trip", "Weekend", "West Africa"] as TourFilter[]).map((f) => (
                <button
                  key={f}
                  className={`orl-filter-btn${tourFilter === f ? " orl-filter-btn--active" : ""}`}
                  onClick={() => setTourFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="orl-cards-grid">
            {filteredTours.map((tour) => (
              <div key={tour.id} className="orl-card">
                <div className="orl-card-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #163020 0%, #0f2318 100%)" }} />
                  <div className="orl-card-badge-tl">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Vetted
                  </div>
                  <div className="orl-card-badge-br">{tour.type}</div>
                </div>
                <div className="orl-card-body">
                  <p className="orl-card-planner">Led by {tour.planner}</p>
                  <h3 className="orl-card-title">{tour.title}</h3>
                  <div className="orl-card-date">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                    </svg>
                    {tour.dates} · {tour.location}
                  </div>
                  <div className="orl-deposit-pill">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                      <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" />
                    </svg>
                    Book with {tour.deposit} deposit
                  </div>
                  <div className="orl-card-footer">
                    <div>
                      <div className="orl-card-price">{tour.price}</div>
                      <div className="orl-card-spots">⚠ {tour.spots}</div>
                    </div>
                    <button className="orl-card-action" onClick={() => openJoin("insider")}>Book Trip</button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pay Small-Small Banner */}
          <div className="orl-pss-banner">
            <div className="orl-pss-grid">
              <div>
                <span className="orl-pss-badge">
                  <svg viewBox="0 0 20 20" fill="currentColor" width="12" height="12">
                    <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
                    <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" />
                  </svg>
                  Origins Travel Wallet
                </span>
                <h3 className="orl-pss-title">Pay in instalments — not all at once</h3>
                <button className="orl-pss-link" onClick={() => setModal("policy")}>
                  Read the payment policy →
                </button>
              </div>
              <div className="orl-pss-step">
                <div className="orl-pss-num orl-pss-num--dark">1</div>
                <p className="orl-pss-step-text"><strong>Book with 25%</strong> Pay the deposit to lock your spot. Fully refundable up to 60 days out.</p>
              </div>
              <div className="orl-pss-step">
                <div className="orl-pss-num orl-pss-num--dark" style={{ background: "#f97316" }}>2</div>
                <p className="orl-pss-step-text"><strong>Top up your Wallet</strong> Add funds any time. We'll auto-deduct instalment 2 and 3 for you.</p>
              </div>
              <div className="orl-pss-step">
                <div className="orl-pss-num orl-pss-num--green">3</div>
                <p className="orl-pss-step-text"><strong>Travel, settled</strong> Final balance clears 14 days before departure. Pack your bags.</p>
              </div>
            </div>
          </div>

          {/* Partner callout */}
          <div className="orl-partner-callout">
            <div className="orl-partner-callout-text">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
              </svg>
              <span>Are you a trip planner or group travel organiser? List your experiences on Tour Origins and reach our community of culture-first travellers.</span>
            </div>
            <button className="orl-partner-btn" onClick={() => setModal("partner")}>Apply as a Partner →</button>
          </div>
        </div>
      </section>

      {/* ── Short-Stay Vault ── */}
      <section className="orl-section orl-section--sand" id="stays">
        <div className="orl-container">
          <div className="orl-section-header-row">
            <div>
              <span className="orl-section-eyebrow">
                <svg viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                </svg>
                Short-Stay Vault
              </span>
              <h2 className="orl-section-heading">Member-only accommodation picks</h2>
              <p className="orl-section-lead">
                Every listing in the Vault has been reviewed by an Origins member. No spam, no ghostings — real places, real feedback.
              </p>
            </div>
            <div className="orl-filter-group">
              {(["All", "Budget", "Mid", "Group"] as StayFilter[]).map((f) => (
                <button
                  key={f}
                  className={`orl-filter-btn${stayFilter === f ? " orl-filter-btn--active" : ""}`}
                  onClick={() => setStayFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="orl-cards-grid">
            {filteredStays.map((stay) => (
              <div key={stay.id} className="orl-card">
                <div className="orl-card-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #1c1917 0%, #44403c 100%)" }} />
                  <div className="orl-card-badge-tl">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Member Vetted
                  </div>
                  {stay.locked && (
                    <div style={{ position: "absolute", inset: 0, background: "rgba(9,21,14,0.7)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "0.75rem", padding: "1rem 1.5rem", textAlign: "center", color: "#fff" }}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} style={{ margin: "0 auto 0.5rem", display: "block" }}>
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
                        </svg>
                        <div style={{ fontWeight: 700, fontSize: "0.875rem" }}>City Explorer+</div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="orl-card-body">
                  <span className={`orl-stay-tier-pill orl-stay-tier-pill--${stay.tier}`}>{stay.tierLabel}</span>
                  <div className="orl-stay-loc">
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                    {stay.location}
                  </div>
                  <h3 className="orl-card-title">{stay.title}</h3>
                  <p className="orl-stay-perks">{stay.perks}</p>
                  <div className="orl-card-footer">
                    <div className="orl-card-price">{stay.price}</div>
                    {stay.locked ? (
                      <button className="orl-stay-lock" onClick={() => openJoin("explorer")}>
                        <svg viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                        </svg>
                        Unlock
                      </button>
                    ) : (
                      <button className="orl-card-action" onClick={() => openJoin("explorer")}>View Stay</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="orl-unlock-banner">
            <div className="orl-unlock-row">
              <div className="orl-unlock-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <div>
                <p className="orl-unlock-title">Unlock the full Short-Stay Vault</p>
                <p className="orl-unlock-sub">City Explorer membership gives you access to all 40+ vetted listings across Nigeria and West Africa.</p>
              </div>
            </div>
            <button className="orl-unlock-cta" onClick={() => openJoin("explorer")}>
              Join as City Explorer — ₦3,500/mo
            </button>
          </div>
        </div>
      </section>

      {/* ── Origins Journal ── */}
      <section className="orl-section" id="journal">
        <div className="orl-container">
          <div className="orl-section-header-row">
            <div>
              <span className="orl-section-eyebrow">
                <svg viewBox="0 0 20 20" fill="currentColor">
                  <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                </svg>
                Origins Journal
              </span>
              <h2 className="orl-section-heading">Travel writing worth reading</h2>
              <p className="orl-section-lead">
                City insider guides, trip memoirs, and practical travel blueprints — written by community members and editors who actually live there.
              </p>
            </div>
          </div>

          <div className="orl-journal-grid">
            {ARTICLES.map((article) => (
              <div key={article.id} className="orl-article">
                <div className="orl-article-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #1c1917 0%, #57534e 100%)" }} />
                  <span className={`orl-article-tag ${article.tagStyle}`}>{article.tag}</span>
                </div>
                <div className="orl-article-body">
                  <p className="orl-article-meta">{article.author} · {article.readTime}</p>
                  <h3 className="orl-article-title">{article.title}</h3>
                  <p className="orl-article-excerpt">{article.excerpt}</p>
                  <button
                    className="orl-article-cta"
                    onClick={() => { setActiveArticle(article); setModal("article"); }}
                  >
                    Read more
                    <svg viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pricing ── */}
      <section className="orl-pricing-section" id="pricing">
        <div className="orl-container">
          <div className="orl-pricing-header">
            <p className="orl-pricing-eyebrow">Membership</p>
            <h2 className="orl-pricing-heading">Pick your level</h2>
            <p className="orl-pricing-sub">Start free, upgrade any time. No lock-in.</p>
            <div className="orl-billing-toggle">
              <span style={{ opacity: yearly ? 0.5 : 1 }}>Monthly</span>
              <button className="orl-toggle-track" onClick={() => setYearly((v) => !v)} aria-label="Toggle billing period">
                <span className={`orl-toggle-dot${yearly ? " orl-toggle-dot--on" : ""}`} />
              </button>
              <span style={{ opacity: yearly ? 1 : 0.5 }}>
                Yearly <span className="orl-yearly-badge">Save 2 months</span>
              </span>
            </div>
          </div>

          <div className="orl-tier-grid">
            {/* Insider */}
            <div className="orl-tier-card">
              <h3 className="orl-tier-name">Insider</h3>
              <p className="orl-tier-desc">Join the community. Read the Journal. Travel with us.</p>
              <div className="orl-tier-price-block">
                <div>
                  <span className="orl-tier-price">{yearly ? "₦9,000" : "₦900"}</span>
                  <span className="orl-tier-period">/{yearly ? "year" : "month"}</span>
                </div>
                {yearly && <p className="orl-tier-subnote orl-tier-subnote--green">Save ₦1,800 vs monthly</p>}
              </div>
              <ul className="orl-tier-features">
                {[
                  "Full access to Origins Journal",
                  "Early access to new trip announcements",
                  "Community discussion boards",
                  "Waitlist priority on popular trips",
                  "25% deposit booking on all tours",
                ].map((f, i) => (
                  <li key={i} className="orl-tier-feature">
                    <svg viewBox="0 0 20 20" fill="currentColor" className="orl-tier-feature-check--forest">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <button className="orl-tier-cta orl-tier-cta--forest" onClick={() => openJoin("insider")}>
                Join as Insider
              </button>
            </div>

            {/* City Explorer — featured */}
            <div className="orl-tier-card orl-tier-card--featured">
              <span className="orl-tier-featured-pill">Most Popular</span>
              <h3 className="orl-tier-name">City Explorer</h3>
              <p className="orl-tier-desc">Unlock the Short-Stay Vault and member discounts.</p>
              <div className="orl-tier-price-block">
                <div>
                  <span className="orl-tier-price">{yearly ? "₦35,000" : "₦3,500"}</span>
                  <span className="orl-tier-period">/{yearly ? "year" : "month"}</span>
                </div>
                {yearly && <p className="orl-tier-subnote orl-tier-subnote--green">Save ₦7,000 vs monthly</p>}
              </div>
              <ul className="orl-tier-features">
                {[
                  "Everything in Insider",
                  "Full Short-Stay Vault access (40+ listings)",
                  "Reduced booking fee (5% → 2.5%)",
                  "Member-only last-minute deals",
                  "City Explorer badge + community status",
                ].map((f, i) => (
                  <li key={i} className="orl-tier-feature">
                    <svg viewBox="0 0 20 20" fill="currentColor" className="orl-tier-feature-check--brand">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <button className="orl-tier-cta orl-tier-cta--brand" onClick={() => openJoin("explorer")}>
                Join as City Explorer
              </button>
            </div>

            {/* All-Access Nomad — dark */}
            <div className="orl-tier-card orl-tier-card--dark">
              <span className="orl-tier-dark-pill">Full Access</span>
              <h3 className="orl-tier-name">All-Access Nomad</h3>
              <p className="orl-tier-desc">Your own trip concierge. Priority on every listing.</p>
              <div className="orl-tier-price-block">
                <div>
                  <span className="orl-tier-price">{yearly ? "₦145,000" : "₦15,000"}</span>
                  <span className="orl-tier-period">/{yearly ? "year" : "month"}</span>
                </div>
                {yearly ? (
                  <p className="orl-tier-subnote orl-tier-subnote--orange">Save ₦35,000 vs monthly</p>
                ) : (
                  <p className="orl-tier-subnote orl-tier-subnote--muted">Or ₦145,000/year</p>
                )}
              </div>
              <ul className="orl-tier-features">
                {[
                  "Everything in City Explorer",
                  "Dedicated trip concierge (1:1 planning)",
                  "Priority spot-holds — 72hr before public",
                  "Origins welcome kit on your first trip",
                  "Nomad Badge + featured directory listing",
                ].map((f, i) => (
                  <li key={i} className="orl-tier-feature">
                    <svg viewBox="0 0 20 20" fill="currentColor" style={{ color: "#6ee7b7" }}>
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <button className="orl-tier-cta orl-tier-cta--white" onClick={() => openJoin("nomad")}>
                Join as Nomad
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="orl-faq-section">
        <div className="orl-container">
          <h2 className="orl-faq-heading">Frequently asked questions</h2>
          <div className="orl-faq-list">
            {FAQS.map((faq, i) => (
              <details key={i} className="orl-faq-item">
                <summary className="orl-faq-summary">
                  {faq.q}
                  <svg className="orl-faq-chevron" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </summary>
                <div className="orl-faq-answer">{faq.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="orl-footer">
        <div className="orl-container">
          <div className="orl-footer-inner">
            <div className="orl-footer-brand">
              <div className="orl-footer-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                  <circle cx="12" cy="9" r="2.5" />
                </svg>
              </div>
              <div>
                <span className="orl-footer-name">Tour Origins</span>
                <span className="orl-footer-sub">by Moveee</span>
              </div>
            </div>
            <div className="orl-footer-links">
              <button onClick={() => setModal("policy")}>Payment Policy</button>
              <button onClick={() => setModal("partner")}>Partner with Us</button>
              <Link href="/origins/dashboard" style={{ color: "#a8a29e", textDecoration: "underline" }}>Member Dashboard</Link>
              <Link href="/" style={{ color: "#a8a29e", textDecoration: "underline" }}>Moveee Magazine</Link>
              <span>© 2026 Moveee</span>
            </div>
          </div>
        </div>
      </footer>

      {/* ── Join Modal ── */}
      <div className={`orl-modal-backdrop${modal === "join" ? " open" : ""}`} onClick={(e) => e.target === e.currentTarget && closeModal()}>
        <div className="orl-modal">
          <button className="orl-modal-close" onClick={closeModal} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Tab switcher */}
          {!joinSuccess && !siSuccess && (
            <div style={{ display: "flex", gap: 0, marginBottom: "1.25rem", background: "var(--ori-sand-100)", borderRadius: "0.75rem", padding: "0.25rem" }}>
              {(["join", "signin"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => switchTab(tab)}
                  style={{
                    flex: 1,
                    padding: "0.5rem",
                    borderRadius: "0.5rem",
                    border: "none",
                    background: modalTab === tab ? "#fff" : "transparent",
                    color: modalTab === tab ? "var(--ori-forest-950)" : "var(--ori-stone-500)",
                    fontWeight: 700,
                    fontSize: "0.8125rem",
                    cursor: "pointer",
                    boxShadow: modalTab === tab ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                    transition: "all 0.15s",
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                  }}
                >
                  {tab === "join" ? "New member" : "Sign in"}
                </button>
              ))}
            </div>
          )}

          {/* ─ JOIN tab ─ */}
          {modalTab === "join" && (
            joinSuccess ? (
              <div className="orl-success-state">
                <div className="orl-success-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="orl-success-title">Welcome to Origins</h3>
                <p className="orl-success-body">
                  You&apos;re in as a <strong>{tierLabel[joinTier]}</strong>. Check your email for a sign-in link — no password needed. Your Moveee account is ready.
                </p>
                <button className="orl-submit-btn orl-submit-btn--forest" style={{ marginTop: "0.5rem" }} onClick={closeModal}>
                  Done
                </button>
              </div>
            ) : (
              <>
                <span className="orl-modal-eyebrow">Joining as {tierLabel[joinTier]}</span>
                <h2 className="orl-modal-title">Join Tour Origins</h2>
                <p className="orl-modal-sub">
                  {yearly
                    ? `${tierYearly[joinTier]}/year — billed annually. Cancel any time.`
                    : `${tierMonthly[joinTier]}/month — cancel any time.`}
                </p>

                {/* Tier selector */}
                <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
                  {(["insider", "explorer", "nomad"] as JoinTier[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => setJoinTier(t)}
                      style={{
                        flex: 1,
                        padding: "0.5rem 0.25rem",
                        borderRadius: "0.75rem",
                        border: joinTier === t ? "2px solid var(--ori-brand)" : "1px solid rgba(28,25,23,0.15)",
                        background: joinTier === t ? "var(--ori-brand-50)" : "#fff",
                        color: joinTier === t ? "var(--ori-brand-900)" : "var(--ori-stone-700)",
                        fontWeight: 700,
                        fontSize: "0.6875rem",
                        cursor: "pointer",
                        lineHeight: 1.3,
                        textAlign: "center",
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                      }}
                    >
                      {tierLabel[t]}
                      <div style={{ fontWeight: 400, opacity: 0.8, marginTop: "0.125rem" }}>{tierMonthly[t]}/mo</div>
                    </button>
                  ))}
                </div>

                <form className="orl-form" onSubmit={handleJoin}>
                  <div>
                    <label className="orl-label" htmlFor="ori-name">Full name</label>
                    <input
                      id="ori-name"
                      className="orl-input"
                      type="text"
                      placeholder="Your name"
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      required
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label className="orl-label" htmlFor="ori-email">Email address</label>
                    <input
                      id="ori-email"
                      className="orl-input"
                      type="email"
                      placeholder="you@example.com"
                      value={joinEmail}
                      onChange={(e) => setJoinEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />
                  </div>
                  <div>
                    <label className="orl-label" htmlFor="ori-city">Your city <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span></label>
                    <select
                      id="ori-city"
                      className="orl-select"
                      value={joinCity}
                      onChange={(e) => setJoinCity(e.target.value)}
                    >
                      <option value="">Select a city…</option>
                      <optgroup label="Nigeria">
                        {NIGERIA_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </optgroup>
                      <optgroup label="West Africa">
                        {OTHER_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </optgroup>
                    </select>
                  </div>

                  {joinError && (
                    <p style={{ color: "#b91c1c", fontSize: "0.875rem", margin: 0 }}>{joinError}</p>
                  )}

                  <button
                    type="submit"
                    className="orl-submit-btn orl-submit-btn--brand"
                    disabled={joinLoading}
                  >
                    {joinLoading ? "Setting up your membership…" : `Join as ${tierLabel[joinTier]}`}
                  </button>

                  <p style={{ fontSize: "0.75rem", color: "#a8a29e", textAlign: "center", margin: 0 }}>
                    By joining you agree to the{" "}
                    <button
                      type="button"
                      onClick={() => setModal("policy")}
                      style={{ color: "var(--ori-brand-deep)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "inherit" }}
                    >
                      Origins payment policy
                    </button>
                    . A sign-in link will be emailed to you.
                  </p>
                </form>
              </>
            )
          )}

          {/* ─ SIGN IN tab ─ */}
          {modalTab === "signin" && (
            siSuccess ? (
              <div className="orl-success-state">
                <div className="orl-success-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="orl-success-title">You&apos;re signed in</h3>
                <p className="orl-success-body">Welcome back to Origins. Your session is ready.</p>
                <button className="orl-submit-btn orl-submit-btn--forest" style={{ marginTop: "0.5rem" }} onClick={closeModal}>
                  Done
                </button>
              </div>
            ) : siStage === "email" ? (
              <>
                <h2 className="orl-modal-title">Sign in to Origins</h2>
                <p className="orl-modal-sub">We&apos;ll email you a 6-digit code — no password needed.</p>
                <form className="orl-form" onSubmit={handleSiEmail} noValidate>
                  <div>
                    <label className="orl-label" htmlFor="si-email">Email address</label>
                    <input
                      id="si-email"
                      className="orl-input"
                      type="email"
                      placeholder="you@example.com"
                      value={siEmail}
                      onChange={(e) => setSiEmail(e.target.value)}
                      required
                      autoComplete="email"
                      disabled={siLoading}
                    />
                  </div>
                  {siError && <p style={{ color: "#b91c1c", fontSize: "0.875rem", margin: 0 }}>{siError}</p>}
                  <button type="submit" className="orl-submit-btn orl-submit-btn--forest" disabled={siLoading}>
                    {siLoading ? "Sending code…" : "Send sign-in code →"}
                  </button>
                  <p style={{ fontSize: "0.75rem", color: "#a8a29e", textAlign: "center", margin: 0 }}>
                    Don&apos;t have an account?{" "}
                    <button type="button" onClick={() => switchTab("join")} style={{ color: "var(--ori-brand-deep)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "inherit" }}>
                      Join Origins
                    </button>
                  </p>
                </form>
              </>
            ) : (
              <>
                <h2 className="orl-modal-title">Enter your code</h2>
                <p className="orl-modal-sub">
                  We sent a 6-digit code to <strong>{siEmail.trim()}</strong>
                </p>
                <form className="orl-form" onSubmit={handleSiCode} noValidate>
                  <div>
                    <label className="orl-label" htmlFor="si-code">6-digit code</label>
                    <input
                      id="si-code"
                      ref={siCodeRef}
                      className="orl-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="123456"
                      value={siCode}
                      onChange={(e) => setSiCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      disabled={siLoading}
                      style={{ fontSize: "1.5rem", letterSpacing: "0.25em", textAlign: "center" }}
                    />
                  </div>
                  {siError && <p style={{ color: "#b91c1c", fontSize: "0.875rem", margin: 0 }}>{siError}</p>}
                  {siNotice && !siError && <p style={{ color: "#059669", fontSize: "0.875rem", margin: 0 }}>{siNotice}</p>}
                  <button type="submit" className="orl-submit-btn orl-submit-btn--forest" disabled={siLoading}>
                    {siLoading ? "Verifying…" : "Sign in →"}
                  </button>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
                    <button
                      type="button"
                      onClick={() => siRequestCode(siEmail.trim(), true)}
                      disabled={siLoading || siResendIn > 0}
                      style={{ background: "none", border: "none", cursor: siResendIn > 0 ? "default" : "pointer", color: siResendIn > 0 ? "#a8a29e" : "var(--ori-brand-deep)", fontSize: "0.75rem", fontWeight: 700, padding: 0, textDecoration: siResendIn > 0 ? "none" : "underline" }}
                    >
                      {siResendIn > 0 ? `Resend in ${siResendIn}s` : "Send a new code"}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setSiStage("email"); setSiCode(""); setSiError(""); setSiNotice(""); }}
                      disabled={siLoading}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "#a8a29e", fontSize: "0.75rem", fontWeight: 700, padding: 0, textDecoration: "underline" }}
                    >
                      Use a different email
                    </button>
                  </div>
                </form>
              </>
            )
          )}
        </div>
      </div>

      {/* ── Policy Modal ── */}
      <div className={`orl-modal-backdrop${modal === "policy" ? " open" : ""}`} onClick={(e) => e.target === e.currentTarget && closeModal()}>
        <div className="orl-modal orl-modal--lg">
          <button className="orl-modal-close" onClick={closeModal} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <h2 className="orl-modal-title">Origins Payment Policy</h2>
          <p className="orl-modal-sub">How deposits, instalments, and refunds work.</p>

          <div className="orl-policy-block">
            <p className="orl-policy-block-title">Deposit &amp; instalment schedule</p>
            <p className="orl-policy-block-body">
              All Origins tours require a 25% deposit at booking. The remaining balance is split into equal instalments due at 60, 30, and 14 days before departure. Exact schedules are shown per trip at checkout.
            </p>
          </div>
          <div className="orl-policy-block">
            <p className="orl-policy-block-title">Refund windows</p>
            <p className="orl-policy-block-body">
              Full refund (including deposit) up to 60 days before departure. 50% refund between 60 and 30 days. No cash refund within 30 days — trip credit valid for 12 months is issued instead.
            </p>
          </div>
          <div className="orl-policy-block orl-policy-block--accent">
            <p className="orl-policy-block-title">What happens if a trip is cancelled by Origins?</p>
            <p className="orl-policy-block-body">
              If Tour Origins cancels a trip, you receive a full refund of all amounts paid within 7 business days — no deductions, no credit-only nonsense.
            </p>
          </div>
          <div className="orl-policy-block">
            <p className="orl-policy-block-title">Origins Travel Wallet</p>
            <p className="orl-policy-block-body">
              Funds held in your Origins Travel Wallet are real money — they can be used toward any Origins booking or withdrawn back to your bank account at any time, with a 2–5 day processing window.
            </p>
          </div>

          <button className="orl-submit-btn orl-submit-btn--forest" style={{ marginTop: "1.25rem" }} onClick={closeModal}>Got it</button>
        </div>
      </div>

      {/* ── Partner Modal ── */}
      <div className={`orl-modal-backdrop${modal === "partner" ? " open" : ""}`} onClick={(e) => e.target === e.currentTarget && closeModal()}>
        <div className="orl-modal">
          <button className="orl-modal-close" onClick={closeModal} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <span className="orl-modal-eyebrow orl-modal-eyebrow--green">Partner Application</span>
          <h2 className="orl-modal-title">List on Tour Origins</h2>
          <p className="orl-modal-sub">We review all applications within 10 business days.</p>

          <form className="orl-form" onSubmit={(e) => { e.preventDefault(); closeModal(); }}>
            <div>
              <label className="orl-label">Your name / organisation</label>
              <input className="orl-input" type="text" placeholder="e.g. Wanderlust Travels" required />
            </div>
            <div>
              <label className="orl-label">Email</label>
              <input className="orl-input" type="email" placeholder="you@example.com" required />
            </div>
            <div>
              <label className="orl-label">What do you offer?</label>
              <select className="orl-select" required defaultValue="">
                <option value="" disabled>Select…</option>
                <option>Group tours / day trips</option>
                <option>Short-stay accommodation</option>
                <option>Both</option>
              </select>
            </div>
            <div>
              <label className="orl-label">Tell us about your experience</label>
              <textarea
                className="orl-input"
                rows={3}
                placeholder="Past trips, number of guests, locations…"
                style={{ resize: "vertical" }}
              />
            </div>
            <button type="submit" className="orl-submit-btn orl-submit-btn--forest">
              Submit Application
            </button>
          </form>
        </div>
      </div>

      {/* ── Article Preview Modal ── */}
      <div className={`orl-modal-backdrop${modal === "article" ? " open" : ""}`} onClick={(e) => e.target === e.currentTarget && closeModal()}>
        <div className="orl-modal orl-modal--lg">
          <button className="orl-modal-close" onClick={closeModal} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          {activeArticle && (
            <>
              <span className="orl-modal-eyebrow">Origins Journal</span>
              <h2 className="orl-modal-title">{activeArticle.title}</h2>
              <p style={{ fontSize: "0.75rem", color: "#a8a29e", marginBottom: "1rem" }}>
                {activeArticle.author} · {activeArticle.readTime}
              </p>
              <p style={{ fontSize: "0.9375rem", color: "var(--ori-stone-700)", lineHeight: 1.7 }}>
                {activeArticle.excerpt}
              </p>
              <div className="orl-article-modal-footer">
                <p>Full article is available to Origins members.</p>
                <button className="orl-article-modal-join" onClick={() => { closeModal(); openJoin("insider"); }}>
                  Join Origins →
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
