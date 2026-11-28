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
    perks: "Air-con \xb7 Fast Wi-Fi \xb7 2 guests",
    price: "₦28,000/night",
    locked: false,
  },
  {
    id: "2",
    title: "Calabar Riverview Guesthouse",
    location: "Calabar, Cross River",
    tier: "budget",
    tierLabel: "Budget",
    perks: "Air-con \xb7 Self-catering \xb7 2 guests",
    price: "₦14,500/night",
    locked: false,
  },
  {
    id: "3",
    title: "Abuja Group House — Nomad Special",
    location: "Wuse 2, Abuja",
    tier: "group",
    tierLabel: "Group",
    perks: "Air-con \xb7 Full kitchen \xb7 8+ guests",
    price: "₦95,000/night",
    locked: true,
  },
];

const ARTICLES = [
  {
    id: "1",
    tag: "GUIDE",
    tagStyle: "ori-article-tag--guide",
    title: "How to Plan a 10-Day West Africa Trip Without a Travel Agent",
    author: "Chinwe Obi",
    readTime: "8 min read",
    excerpt:
      "From Accra to Dakar, the new wave of independent travel is about knowing the right people, not the right agencies. Here’s what actually works.",
  },
  {
    id: "2",
    tag: "MEMOIR",
    tagStyle: "ori-article-tag--memoir",
    title: "My First Time at the Osun-Osogbo Festival — Nothing Could Have Prepared Me",
    author: "Damilola Fashola",
    readTime: "5 min read",
    excerpt:
      "Every year I read about Osogbo and thought “next year.” Then next year finally came, and I realised I had been wildly underprepared.",
  },
  {
    id: "3",
    tag: "BLUEPRINT",
    tagStyle: "ori-article-tag--blueprint",
    title: "The Origins City Insider Playbook: Calabar Edition",
    author: "Origins Editorial",
    readTime: "12 min read",
    excerpt:
      "The guesthouses the locals actually use. The spots that don’t make TripAdvisor. The contacts you’ll want saved before you land.",
  },
];

const PILLARS = [
  {
    iconClass: "ori-pillar-icon--emerald",
    title: "Vetted by people who travel",
    body: "Every tour and stay on Origins passes a human review by community members who have been there. No bots, no paid placements.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--brand",
    title: "Travel with your people",
    body: "Origins trips are small-group, culture-led experiences. The people around the table will get the references, share the playlist, and understand the vibe.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--amber",
    title: "Pay as you go",
    body: "Lock in your spot with 25% down. Pay the rest in installments before the trip. No big upfront commitment, no stress.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--sky",
    title: "The Origins Journal",
    body: "In-depth travel guides, city insider playbooks, and member stories. Practical knowledge, beautifully written.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    ),
  },
];

const FAQS = [
  {
    q: "What is Tour Origins?",
    a: (
      <div className="ori-faq-answer">
        Tour Origins is a Moveee community for travellers who want curated, group travel experiences within Nigeria and West Africa — plus vetted short-stay accommodation and practical travel journalism. It’s not an agency; it’s a community run by and for people who actually travel.
      </div>
    ),
  },
  {
    q: "How does the installment payment work?",
    a: (
      <div className="ori-faq-answer">
        <p>When you book a tour or stay, you pay a 25% deposit to lock in your spot. The remaining balance goes into instalments before the trip date:</p>
        <ul>
          <li>Deposit (25%): paid at booking</li>
          <li>Instalment 1 (25%): 60 days before the trip</li>
          <li>Instalment 2 (25%): 30 days before the trip</li>
          <li>Final balance (25%): 14 days before the trip</li>
        </ul>
        <p>Exact schedules vary per trip and are shown at checkout.</p>
      </div>
    ),
  },
  {
    q: "What are the Origins membership tiers?",
    a: (
      <div className="ori-faq-answer">
        <p><strong>Insider (₦900/month):</strong> Community access, the Origins Journal, and early access to new trips.</p>
        <p><strong>City Explorer (₦3,500/month):</strong> Everything in Insider plus the Short-Stay Vault and discounted booking fees.</p>
        <p><strong>All-Access Nomad (₦15,000/month):</strong> Everything in City Explorer plus a dedicated trip concierge, priority spot-holds, and an Origins goodie bag on your first trip.</p>
      </div>
    ),
  },
  {
    q: "Can I join as a tour planner or accommodation host?",
    a: (
      <div className="ori-faq-answer">
        Yes. If you run vetted group travel experiences or manage quality short-stay accommodation and want to list on Origins, apply via the partner application form. We review all applications and get back within 10 business days.
      </div>
    ),
  },
  {
    q: "Is Origins only for travel within Nigeria?",
    a: (
      <div className="ori-faq-answer">
        For now, Origins focuses on Nigeria and broader West Africa — Ghana, Senegal, C\xf4te d’Ivoire, Benin, and Togo. We’ll expand to East and Southern Africa based on community demand.
      </div>
    ),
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
  "Accra, Ghana", "Dakar, Senegal", "Lom\xe9, Togo",
  "Cotonou, Benin", "Abidjan, C\xf4te d’Ivoire",
];

/* ── Types ───────────────────────────────────────────────── */
type ModalState = "none" | "join" | "policy" | "partner" | "article";
type JoinTier = "insider" | "explorer" | "nomad";
type TourFilter = "All" | "Day Trip" | "Weekend" | "West Africa";
type StayFilter = "All" | "Budget" | "Mid" | "Group";

/* ── SVG icons ───────────────────────────────────────────── */
function IconCompass({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IconCheck({ size = 16, style, className }: { size?: number; style?: React.CSSProperties; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" style={style} className={className} aria-hidden>
      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
    </svg>
  );
}
function IconX({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
function IconChevronDown({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
    </svg>
  );
}
function IconLock({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
    </svg>
  );
}
function IconShield({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
    </svg>
  );
}
function IconCal({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor">
      <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
    </svg>
  );
}
function IconWallet({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor">
      <path d="M4 4a2 2 0 00-2 2v1h16V6a2 2 0 00-2-2H4z" />
      <path fillRule="evenodd" d="M18 9H2v5a2 2 0 002 2h12a2 2 0 002-2V9zM4 13a1 1 0 011-1h1a1 1 0 110 2H5a1 1 0 01-1-1zm5-1a1 1 0 100 2h1a1 1 0 100-2H9z" clipRule="evenodd" />
    </svg>
  );
}
function IconSuccess({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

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
  const [openFaq, setOpenFaq] = useState<number | null>(null);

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
        setSiError(data?.error || "Couldn’t send a code — try again.");
        return false;
      }
      setSiResendIn(30);
      if (isResend) setSiNotice("A new code is on its way.");
      return true;
    } catch {
      setSiError("Couldn’t reach the server — check your connection.");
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
          setSiError("That code has expired. Hit ‘Send a new code’ to get a fresh one.");
        } else if (errCode === "too_many_attempts") {
          setSiError("Too many incorrect attempts. Request a new code to try again.");
        } else {
          setSiError(vData?.error || "That code didn’t work. Check it, or send a new one.");
        }
        return;
      }
      token = vData.token;
    } catch {
      setSiLoading(false);
      setSiError("Couldn’t reach the server — check your connection.");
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
      const res = await fetch("/api/origins/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: joinName, email: joinEmail, city: joinCity, tier: joinTier }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Something went wrong");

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
      if (!initRes.ok) throw new Error(initData?.error ?? "Couldn’t start checkout");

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
    <div className="ori-page">

      {/* ── Nav ── */}
      <nav className="ori-nav">
        <div className="ori-nav-inner">
          <Link href="/origins" className="ori-nav-logo">
            <span className="ori-nav-logo-icon">
              <IconCompass size={18} />
            </span>
            <span>
              <span className="ori-nav-logo-name">Tour Origins</span>
              <span className="ori-nav-logo-sub">by The Moveee</span>
            </span>
          </Link>

          <ul className="ori-nav-links">
            <li><a href="#tours">Tours</a></li>
            <li><a href="#stays">Short-Stays</a></li>
            <li><a href="#journal">Journal</a></li>
            <li><a href="#pricing">Membership</a></li>
          </ul>

          <div className="ori-nav-cta">
            <button className="ori-btn ori-btn-dark" onClick={() => openJoin("insider")}>
              Join from ₦900
            </button>
            <button
              className="ori-mobile-menu-btn"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen
                ? <IconX size={18} />
                : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="ori-mobile-nav">
            <a href="#tours" onClick={() => setMobileMenuOpen(false)}>Tours</a>
            <a href="#stays" onClick={() => setMobileMenuOpen(false)}>Short-Stays</a>
            <a href="#journal" onClick={() => setMobileMenuOpen(false)}>Journal</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Membership</a>
            <button
              style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: "0.625rem 0", fontWeight: 700, color: "var(--ori-brand-deep)", fontFamily: "inherit", fontSize: "1rem" }}
              onClick={() => { setMobileMenuOpen(false); openJoin("insider"); }}
            >
              Join Origins →
            </button>
          </div>
        )}
      </nav>

      {/* ── Hero ── */}
      <section className="ori-hero">
        <div className="ori-hero-inner">
          <div>
            <div>
              <span className="ori-hero-badge">
                <span className="ori-hero-badge-dot" />
                Now open for 2026–27 season
              </span>
            </div>

            <h1 className="ori-hero-h1">
              Travel Nigeria{" "}
              <em>and beyond</em>{" "}
              — with people who get it
            </h1>

            <p className="ori-hero-lead">
              <strong>Tour Origins</strong> is the <strong>Moveee</strong> community for culture-first travellers.{" "}
              <strong>Vetted group trips.</strong> Member-only short-stays. A Travel Wallet that lets you{" "}
              <strong>pay in instalments</strong>. And a magazine full of insider guides written by people who actually live there.
            </p>

            <div className="ori-hero-ctas">
              <button className="ori-btn ori-btn-primary" onClick={() => openJoin("insider")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Join Tour Origins
              </button>
              <a href="#tours" className="ori-btn ori-btn-outline">
                Browse Trips
              </a>
            </div>

            <div className="ori-hero-social-proof">
              <div className="ori-avatar-stack">
                {[
                  { l: "A", bg: "#7a241c" },
                  { l: "K", bg: "#b38238" },
                  { l: "F", bg: "#09150e" },
                  { l: "T", bg: "#f97316" },
                ].map(({ l, bg }, i) => (
                  <div
                    key={i}
                    className="ori-avatar-more"
                    style={{ background: bg, marginLeft: i === 0 ? 0 : "-0.625rem" }}
                  >
                    {l}
                  </div>
                ))}
                <div className="ori-avatar-more" style={{ background: "var(--ori-forest-900)", marginLeft: "-0.625rem" }}>
                  +12
                </div>
              </div>
              <span>Join 16+ members already on upcoming trips</span>
            </div>
          </div>

          <div>
            <div className="ori-hero-img-wrap">
              <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #163020 0%, #09150e 100%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="rgba(249,115,22,0.25)" strokeWidth={0.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                </svg>
              </div>
              <div className="ori-hero-img-overlay" />
              <div className="ori-hero-float-card">
                <div className="ori-hero-float-label">
                  <span className="ori-float-vetted">
                    <svg width="10" height="10" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                    Next departure
                  </span>
                  <span className="ori-float-pay">Filling fast</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: "var(--ori-forest-950)", marginTop: "0.25rem" }}>
                  Calabar Carnival &amp; Cross River Expedition
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--ori-stone-500)", marginTop: "0.25rem" }}>
                  Dec 20–28 \xb7 9 days \xb7 From ₦185,000
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Why Join (dark) ── */}
      <section className="ori-problem">
        <div className="ori-section-inner">
          <div className="ori-problem-heading">
            <span className="ori-section-label ori-section-label--brand">
              <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              Why Origins?
            </span>
            <h2 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 700, lineHeight: 1.15, margin: "0.5rem 0 1rem", color: "white" }}>
              Built for people who travel differently
            </h2>
            <p style={{ color: "rgba(253,251,247,.65)", fontSize: "1.0625rem", lineHeight: 1.65, maxWidth: "40rem", margin: "0 auto" }}>
              Origins is a community product, not a booking platform. The people recommending trips have done them. The hosts have been vetted by members. Everything is editorially independent.
            </p>
          </div>
          <div className="ori-pillars">
            {PILLARS.map((p, i) => (
              <div key={i} className="ori-pillar">
                <div className={`ori-pillar-icon ${p.iconClass}`}>{p.icon}</div>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Vetted Tours ── */}
      <section className="ori-section" id="tours">
        <div className="ori-section-inner">
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginBottom: "2rem" }}>
            <div>
              <span className="ori-section-label ori-section-label--emerald">
                <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                </svg>
                Upcoming Trips
              </span>
              <h2 className="ori-section-h2">Vetted Origins Tours</h2>
              <p className="ori-section-lead">Each experience is planned and led by a community-vetted trip planner. Small groups. Clear itineraries. Zero surprises.</p>
            </div>
            <div className="ori-filters">
              {(["All", "Day Trip", "Weekend", "West Africa"] as TourFilter[]).map((f) => (
                <button key={f} className={`ori-filter-btn${tourFilter === f ? " ori-filter-btn--active" : ""}`} onClick={() => setTourFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="ori-grid-3">
            {filteredTours.map((tour) => (
              <div key={tour.id} className="ori-card ori-card--tour">
                <div className="ori-card-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #163020 0%, #0f2318 100%)" }} />
                  <div className="ori-card-img-badge">
                    <IconShield size={12} /> Vetted
                  </div>
                  <div className="ori-card-discount-badge">{tour.type}</div>
                </div>
                <div className="ori-card-body">
                  <p className="ori-card-planner">Led by {tour.planner}</p>
                  <h3 className="ori-card-title">{tour.title}</h3>
                  <div className="ori-card-date">
                    <IconCal size={12} />
                    {tour.dates} \xb7 {tour.location}
                  </div>
                  <div className="ori-deposit-box">
                    <IconWallet size={12} />
                    Book with {tour.deposit} deposit
                  </div>
                  <div className="ori-card-footer">
                    <div>
                      <div className="ori-card-price">{tour.price}</div>
                      <div className="ori-card-spots">⚠ {tour.spots}</div>
                    </div>
                    <button className="ori-card-cta-btn" onClick={() => openJoin("insider")}>Book Trip</button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pay Small-Small Banner */}
          <div className="ori-pss-banner" style={{ background: "var(--ori-sand-100)", border: "1px solid var(--ori-stone-200)" }}>
            <div style={{ marginBottom: "1.25rem" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", background: "var(--ori-forest-900)", color: "white", fontSize: "0.6875rem", fontWeight: 700, padding: "0.25rem 0.75rem", borderRadius: "9999px", letterSpacing: "0.05em", textTransform: "uppercase" }}>
                <IconWallet size={10} /> Origins Travel Wallet
              </span>
              <h3 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "1.5rem", fontWeight: 700, color: "var(--ori-forest-950)", margin: "0.5rem 0 0.25rem" }}>
                Pay Small-Small — not all at once
              </h3>
              <button style={{ background: "none", border: "none", color: "var(--ori-brand-deep)", fontWeight: 700, cursor: "pointer", fontSize: "0.875rem", fontFamily: "inherit", padding: 0 }} onClick={() => setModal("policy")}>
                Read the payment policy →
              </button>
            </div>
            <div className="ori-pss-steps">
              {[
                { n: "1", title: "Book with 25%", body: "Pay the deposit to lock your spot. Fully refundable up to 60 days out.", cls: "" },
                { n: "2", title: "Top up your Wallet", body: "Add funds any time. We’ll auto-deduct instalment 2 and 3 for you.", cls: "" },
                { n: "3", title: "Travel, settled", body: "Final balance clears 14 days before departure. Pack your bags.", cls: "ori-step-num--emerald" },
                { n: "4", title: "Earn travel credits", body: "Every completed trip earns credits toward your next booking.", cls: "" },
              ].map((step, i) => (
                <div key={i} className="ori-pss-step">
                  <div className={`ori-step-num ${step.cls}`}>{step.n}</div>
                  <p><strong style={{ display: "block", color: "var(--ori-forest-950)" }}>{step.title}</strong>{step.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Partner callout */}
          <div className="ori-partner-callout">
            <div>
              <p style={{ fontWeight: 700, fontSize: "0.875rem", color: "rgb(5,150,105)", margin: "0 0 0.25rem" }}>
                Are you a trip planner or group travel organiser?
              </p>
              <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", margin: 0 }}>
                List your experiences on Tour Origins and reach our community of culture-first travellers.
              </p>
            </div>
            <button className="ori-partner-callout-btn" onClick={() => setModal("partner")}>
              Apply as a Partner →
            </button>
          </div>
        </div>
      </section>

      {/* ── Short-Stay Vault ── */}
      <section className="ori-section ori-section--alt" id="stays">
        <div className="ori-section-inner">
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginBottom: "2rem" }}>
            <div>
              <span className="ori-section-label ori-section-label--brand">
                <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                </svg>
                Short-Stay Vault
              </span>
              <h2 className="ori-section-h2">Member-only accommodation picks</h2>
              <p className="ori-section-lead">Every listing in the Vault has been reviewed by an Origins member. No spam, no ghostings — real places, real feedback.</p>
            </div>
            <div className="ori-filters">
              {(["All", "Budget", "Mid", "Group"] as StayFilter[]).map((f) => (
                <button key={f} className={`ori-filter-btn${stayFilter === f ? " ori-filter-btn--active" : ""}`} onClick={() => setStayFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="ori-grid-3">
            {filteredStays.map((stay) => (
              <div key={stay.id} className="ori-card ori-stay-card">
                <div className="ori-card-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #1c1917 0%, #44403c 100%)" }} />
                  <div className="ori-card-img-badge">
                    <IconShield size={12} /> Member Vetted
                  </div>
                  {stay.locked && (
                    <div style={{ position: "absolute", inset: 0, background: "rgba(9,21,14,0.72)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", borderRadius: "0.75rem", padding: "1rem 1.5rem", textAlign: "center", color: "#fff" }}>
                        <IconLock size={22} />
                        <div style={{ fontWeight: 700, fontSize: "0.8125rem", marginTop: "0.375rem" }}>City Explorer+</div>
                      </div>
                    </div>
                  )}
                </div>
                <div className="ori-card-body">
                  <span style={{ display: "inline-block", fontSize: "0.6875rem", fontWeight: 700, padding: "0.125rem 0.5rem", borderRadius: "9999px", background: stay.tier === "budget" ? "var(--ori-emerald-100)" : stay.tier === "group" ? "var(--ori-amber-100)" : "var(--ori-brand-100)", color: stay.tier === "budget" ? "var(--ori-emerald-800)" : stay.tier === "group" ? "var(--ori-amber-800)" : "var(--ori-brand-900)", marginBottom: "0.5rem" }}>
                    {stay.tierLabel}
                  </span>
                  <h3 className="ori-card-title">{stay.title}</h3>
                  <p style={{ fontSize: "0.75rem", color: "var(--ori-stone-500)", margin: "0.25rem 0 0.5rem" }}>{stay.location}</p>
                  <p style={{ fontSize: "0.75rem", color: "var(--ori-stone-600)" }}>{stay.perks}</p>
                  <div className="ori-card-footer">
                    <div className="ori-stay-price">{stay.price}</div>
                    {stay.locked ? (
                      <button className="ori-stay-lock-btn" onClick={() => openJoin("explorer")}>
                        <IconLock size={12} /> Unlock
                      </button>
                    ) : (
                      <button className="ori-card-cta-btn" onClick={() => openJoin("explorer")}>View Stay</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="ori-unlock-banner">
            <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
              <div className="ori-unlock-icon">
                <IconLock size={22} />
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: "1rem", color: "var(--ori-forest-950)", margin: "0 0 0.25rem" }}>Unlock the full Short-Stay Vault</p>
                <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", margin: 0 }}>City Explorer membership gives you access to all 40+ vetted listings across Nigeria and West Africa.</p>
              </div>
            </div>
            <button className="ori-btn ori-btn-primary ori-btn-sm" style={{ borderRadius: "0.75rem", padding: "0.75rem 1.25rem", whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => openJoin("explorer")}>
              Join as City Explorer — ₦3,500/mo
            </button>
          </div>
        </div>
      </section>

      {/* ── Origins Journal ── */}
      <section className="ori-section" id="journal">
        <div className="ori-section-inner">
          <div style={{ marginBottom: "2rem" }}>
            <span className="ori-section-label ori-section-label--brand">
              <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor">
                <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
              </svg>
              Origins Journal
            </span>
            <h2 className="ori-section-h2">Travel writing worth reading</h2>
            <p className="ori-section-lead">City insider guides, trip memoirs, and practical travel blueprints — written by community members and editors who actually live there.</p>
          </div>

          <div className="ori-grid-3">
            {ARTICLES.map((article) => (
              <div key={article.id} className="ori-card ori-article-card">
                <div className="ori-article-img">
                  <div style={{ width: "100%", height: "100%", background: "linear-gradient(135deg, #1c1917 0%, #57534e 100%)" }} />
                  <span className={`ori-article-tag-pill ${article.tagStyle}`}>{article.tag}</span>
                </div>
                <div className="ori-article-body">
                  <div>
                    <p className="ori-article-meta">{article.author} \xb7 {article.readTime}</p>
                    <h3 className="ori-article-h3">{article.title}</h3>
                    <p className="ori-article-excerpt">{article.excerpt}</p>
                  </div>
                  <button className="ori-article-read-btn" onClick={() => { setActiveArticle(article); setModal("article"); }}>
                    Read more
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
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
      <section className="ori-section ori-section--alt" id="pricing">
        <div className="ori-section-inner">
          <div style={{ textAlign: "center", marginBottom: "0.5rem" }}>
            <span className="ori-section-label ori-section-label--brand">Membership</span>
            <h2 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)", fontWeight: 700, color: "var(--ori-forest-950)", margin: "0.375rem 0 0.5rem", lineHeight: 1.2 }}>
              Pick your level
            </h2>
            <p style={{ fontSize: "0.9375rem", color: "var(--ori-stone-600)" }}>Start free, upgrade any time. No lock-in.</p>
          </div>
          <div className="ori-pricing-toggle">
            <span style={{ opacity: yearly ? 0.5 : 1 }}>Monthly</span>
            <button className="ori-toggle-track" onClick={() => setYearly((v) => !v)} aria-label="Toggle billing period">
              <span className={`ori-toggle-thumb${yearly ? " ori-toggle-thumb--on" : ""}`} />
            </button>
            <span style={{ opacity: yearly ? 1 : 0.5 }}>
              Yearly <span className="ori-save-pill">Save 2 months</span>
            </span>
          </div>

          <div className="ori-tier-cards">
            {/* Insider */}
            <div className="ori-tier-card ori-tier-card--insider">
              <span className="ori-tier-popular-badge">Most Popular</span>
              <div>
                <p className="ori-tier-name">Insider</p>
                <p className="ori-tier-desc">Join the community. Read the Journal. Travel with us.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">{yearly ? "₦9,000" : "₦900"}</span>
                  <span className="ori-tier-period">/{yearly ? "year" : "month"}</span>
                  {yearly && <p className="ori-tier-subnote">Save ₦1,800 vs monthly</p>}
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Full access to Origins Journal",
                    "Early access to new trip announcements",
                    "Community discussion boards",
                    "Waitlist priority on popular trips",
                    "25% deposit booking on all tours",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-brand)", flexShrink: 0, marginTop: "0.0625rem" }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--insider" onClick={() => openJoin("insider")}>
                Join as Insider
              </button>
            </div>

            {/* City Explorer */}
            <div className="ori-tier-card ori-tier-card--explorer">
              <div>
                <p className="ori-tier-name">City Explorer</p>
                <p className="ori-tier-desc">Unlock the Short-Stay Vault and member discounts.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">{yearly ? "₦35,000" : "₦3,500"}</span>
                  <span className="ori-tier-period">/{yearly ? "year" : "month"}</span>
                  {yearly && <p className="ori-tier-subnote">Save ₦7,000 vs monthly</p>}
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Everything in Insider",
                    "Full Short-Stay Vault access (40+ listings)",
                    "Reduced booking fee (5% → 2.5%)",
                    "Member-only last-minute deals",
                    "City Explorer badge + community status",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-forest-900)", flexShrink: 0, marginTop: "0.0625rem" }} className="ori-tier-feature-check" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--explorer" onClick={() => openJoin("explorer")}>
                Join as City Explorer
              </button>
            </div>

            {/* All-Access Nomad */}
            <div className="ori-tier-card ori-tier-card--nomad">
              <div>
                <p className="ori-tier-name">All-Access Nomad</p>
                <p className="ori-tier-desc">Your own trip concierge. Priority on every listing.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">{yearly ? "₦145,000" : "₦15,000"}</span>
                  <span className="ori-tier-period">/{yearly ? "year" : "month"}</span>
                  {yearly ? (
                    <p className="ori-tier-subnote">Save ₦35,000 vs monthly</p>
                  ) : (
                    <p className="ori-tier-subnote">Or ₦145,000/year</p>
                  )}
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Everything in City Explorer",
                    "Dedicated trip concierge (1:1 planning)",
                    "Priority spot-holds — 72hr before public",
                    "Origins welcome kit on your first trip",
                    "Nomad Badge + featured directory listing",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-brand)", flexShrink: 0, marginTop: "0.0625rem" }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--nomad" onClick={() => openJoin("nomad")}>
                Join as Nomad
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="ori-faq-section">
        <div className="ori-section-inner">
          <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
            <h2 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)", fontWeight: 700, color: "var(--ori-forest-950)" }}>
              Frequently asked questions
            </h2>
          </div>
          <div className="ori-faq-list">
            {FAQS.map((faq, i) => (
              <div key={i} className="ori-faq-item">
                <button
                  className="ori-faq-trigger"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  {faq.q}
                  <span className={`ori-faq-chevron${openFaq === i ? " ori-faq-chevron--open" : ""}`}>
                    <IconChevronDown size={16} />
                  </span>
                </button>
                {openFaq === i && faq.a}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="ori-footer">
        <div className="ori-footer-inner">
          <div className="ori-footer-logo">
            <div className="ori-footer-logo-icon">
              <IconCompass size={18} />
            </div>
            <div>
              <span className="ori-footer-logo-name">Tour Origins</span>
              <span className="ori-footer-logo-sub">by The Moveee</span>
            </div>
          </div>
          <div className="ori-footer-links">
            <button onClick={() => setModal("policy")}>Payment Policy</button>
            <button onClick={() => setModal("partner")}>Partner with Us</button>
            <Link href="/origins/dashboard" style={{ color: "rgba(168,162,158,1)", textDecoration: "underline" }}>Member Dashboard</Link>
            <Link href="/" style={{ color: "rgba(168,162,158,1)", textDecoration: "underline" }}>Moveee Magazine</Link>
            <span>\xa9 2026 Moveee</span>
          </div>
        </div>
      </footer>

      {/* ══ Modals ══════════════════════════════════════════════ */}

      {/* Join Modal */}
      {modal === "join" && (
        <div className="ori-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="ori-modal">
            <button className="ori-modal-close" onClick={closeModal} aria-label="Close">
              <IconX size={16} />
            </button>

            {!joinSuccess && !siSuccess && (
              <div style={{ display: "flex", gap: 0, marginBottom: "1.25rem", background: "var(--ori-sand-100)", borderRadius: "0.75rem", padding: "0.25rem" }}>
                {(["join", "signin"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => switchTab(tab)}
                    style={{ flex: 1, padding: "0.5rem", borderRadius: "0.5rem", border: "none", background: modalTab === tab ? "#fff" : "transparent", color: modalTab === tab ? "var(--ori-forest-950)" : "var(--ori-stone-500)", fontWeight: 700, fontSize: "0.8125rem", cursor: "pointer", boxShadow: modalTab === tab ? "0 1px 4px rgba(0,0,0,0.08)" : "none", transition: "all 0.15s", fontFamily: "inherit" }}
                  >
                    {tab === "join" ? "New member" : "Sign in"}
                  </button>
                ))}
              </div>
            )}

            {/* Join tab */}
            {modalTab === "join" && (
              joinSuccess ? (
                <div className="ori-success">
                  <div className="ori-success-icon"><IconSuccess size={36} /></div>
                  <h3 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "1.25rem", fontWeight: 700, color: "var(--ori-forest-950)", margin: 0 }}>Welcome to Origins</h3>
                  <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", textAlign: "center", margin: 0 }}>
                    You’re in as a <strong>{tierLabel[joinTier]}</strong>. Check your email for a sign-in link.
                  </p>
                  <button className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} onClick={closeModal}>Done</button>
                </div>
              ) : (
                <>
                  <span className="ori-modal-pill ori-modal-pill--brand">Joining as {tierLabel[joinTier]}</span>
                  <h2 className="ori-modal-h3">Join Tour Origins</h2>
                  <p className="ori-modal-subtext">
                    {yearly ? `${tierYearly[joinTier]}/year — billed annually.` : `${tierMonthly[joinTier]}/month — cancel any time.`}
                  </p>

                  <div style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}>
                    {(["insider", "explorer", "nomad"] as JoinTier[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setJoinTier(t)}
                        style={{ flex: 1, padding: "0.5rem 0.25rem", borderRadius: "0.75rem", border: joinTier === t ? "2px solid var(--ori-brand)" : "1px solid rgba(28,25,23,0.15)", background: joinTier === t ? "var(--ori-brand-50)" : "#fff", color: joinTier === t ? "var(--ori-brand-900)" : "var(--ori-stone-700)", fontWeight: 700, fontSize: "0.6875rem", cursor: "pointer", lineHeight: 1.3, textAlign: "center", fontFamily: "inherit" }}
                      >
                        {tierLabel[t]}
                        <div style={{ fontWeight: 400, opacity: 0.8, marginTop: "0.125rem" }}>{tierMonthly[t]}/mo</div>
                      </button>
                    ))}
                  </div>

                  <form className="ori-form" onSubmit={handleJoin}>
                    <div>
                      <label className="ori-form-label" htmlFor="ori-name">Full name</label>
                      <input id="ori-name" className="ori-input" type="text" placeholder="Your name" value={joinName} onChange={(e) => setJoinName(e.target.value)} required autoComplete="name" />
                    </div>
                    <div>
                      <label className="ori-form-label" htmlFor="ori-email">Email address</label>
                      <input id="ori-email" className="ori-input" type="email" placeholder="you@example.com" value={joinEmail} onChange={(e) => setJoinEmail(e.target.value)} required autoComplete="email" />
                    </div>
                    <div>
                      <label className="ori-form-label" htmlFor="ori-city">Your city <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span></label>
                      <select id="ori-city" className="ori-input ori-select" value={joinCity} onChange={(e) => setJoinCity(e.target.value)}>
                        <option value="">Select a city…</option>
                        <optgroup label="Nigeria">
                          {NIGERIA_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </optgroup>
                        <optgroup label="West Africa">
                          {OTHER_CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </optgroup>
                      </select>
                    </div>
                    {joinError && <p className="ori-error">{joinError}</p>}
                    <button type="submit" className="ori-btn ori-btn-primary" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} disabled={joinLoading}>
                      {joinLoading ? "Setting up your membership…" : `Join as ${tierLabel[joinTier]}`}
                    </button>
                    <p style={{ fontSize: "0.75rem", color: "var(--ori-stone-400)", textAlign: "center", margin: 0 }}>
                      By joining you agree to the{" "}
                      <button type="button" onClick={() => setModal("policy")} style={{ color: "var(--ori-brand-deep)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "inherit" }}>
                        Origins payment policy
                      </button>
                      .
                    </p>
                  </form>
                </>
              )
            )}

            {/* Sign in tab */}
            {modalTab === "signin" && (
              siSuccess ? (
                <div className="ori-success">
                  <div className="ori-success-icon"><IconSuccess size={36} /></div>
                  <h3 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "1.25rem", fontWeight: 700, color: "var(--ori-forest-950)", margin: 0 }}>You’re signed in</h3>
                  <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", textAlign: "center", margin: 0 }}>Welcome back to Origins. Your session is ready.</p>
                  <button className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} onClick={closeModal}>Done</button>
                </div>
              ) : siStage === "email" ? (
                <>
                  <h2 className="ori-modal-h3">Sign in to Origins</h2>
                  <p className="ori-modal-subtext">We’ll email you a 6-digit code — no password needed.</p>
                  <form className="ori-form" onSubmit={handleSiEmail} noValidate>
                    <div>
                      <label className="ori-form-label" htmlFor="si-email">Email address</label>
                      <input id="si-email" className="ori-input" type="email" placeholder="you@example.com" value={siEmail} onChange={(e) => setSiEmail(e.target.value)} required autoComplete="email" disabled={siLoading} />
                    </div>
                    {siError && <p className="ori-error">{siError}</p>}
                    <button type="submit" className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} disabled={siLoading}>
                      {siLoading ? "Sending code…" : "Send sign-in code →"}
                    </button>
                    <p style={{ fontSize: "0.75rem", color: "var(--ori-stone-400)", textAlign: "center", margin: 0 }}>
                      Don’t have an account?{" "}
                      <button type="button" onClick={() => switchTab("join")} style={{ color: "var(--ori-brand-deep)", background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline", fontSize: "inherit" }}>
                        Join Origins
                      </button>
                    </p>
                  </form>
                </>
              ) : (
                <>
                  <h2 className="ori-modal-h3">Enter your code</h2>
                  <p className="ori-modal-subtext">We sent a 6-digit code to <strong>{siEmail.trim()}</strong></p>
                  <form className="ori-form" onSubmit={handleSiCode} noValidate>
                    <div>
                      <label className="ori-form-label" htmlFor="si-code">6-digit code</label>
                      <input id="si-code" ref={siCodeRef} className="ori-input" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={siCode} onChange={(e) => setSiCode(e.target.value.replace(/\D/g, "").slice(0, 6))} disabled={siLoading} style={{ fontSize: "1.5rem", letterSpacing: "0.25em", textAlign: "center" }} />
                    </div>
                    {siError && <p className="ori-error">{siError}</p>}
                    {siNotice && !siError && <p style={{ color: "rgb(5,150,105)", fontSize: "0.8125rem", margin: 0 }}>{siNotice}</p>}
                    <button type="submit" className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} disabled={siLoading}>
                      {siLoading ? "Verifying…" : "Sign in →"}
                    </button>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
                      <button type="button" onClick={() => siRequestCode(siEmail.trim(), true)} disabled={siLoading || siResendIn > 0} style={{ background: "none", border: "none", cursor: siResendIn > 0 ? "default" : "pointer", color: siResendIn > 0 ? "var(--ori-stone-400)" : "var(--ori-brand-deep)", fontSize: "0.75rem", fontWeight: 700, padding: 0, textDecoration: siResendIn > 0 ? "none" : "underline" }}>
                        {siResendIn > 0 ? `Resend in ${siResendIn}s` : "Send a new code"}
                      </button>
                      <button type="button" onClick={() => { setSiStage("email"); setSiCode(""); setSiError(""); setSiNotice(""); }} disabled={siLoading} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ori-stone-400)", fontSize: "0.75rem", fontWeight: 700, padding: 0, textDecoration: "underline" }}>
                        Use a different email
                      </button>
                    </div>
                  </form>
                </>
              )
            )}
          </div>
        </div>
      )}

      {/* Policy Modal */}
      {modal === "policy" && (
        <div className="ori-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="ori-modal ori-modal--wide">
            <button className="ori-modal-close" onClick={closeModal} aria-label="Close"><IconX size={16} /></button>
            <h2 className="ori-modal-h3">Origins Payment Policy</h2>
            <p className="ori-modal-subtext">How deposits, instalments, and refunds work.</p>
            <div style={{ marginTop: "1.25rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {[
                { title: "Deposit & instalment schedule", body: "All Origins tours require a 25% deposit at booking. The remaining balance is split into equal instalments due at 60, 30, and 14 days before departure. Exact schedules are shown per trip at checkout.", accent: false },
                { title: "Refund windows", body: "Full refund (including deposit) up to 60 days before departure. 50% refund between 60 and 30 days. No cash refund within 30 days — trip credit valid for 12 months is issued instead.", accent: false },
                { title: "What happens if a trip is cancelled by Origins?", body: "If Tour Origins cancels a trip, you receive a full refund of all amounts paid within 7 business days — no deductions, no credit-only nonsense.", accent: true },
                { title: "Origins Travel Wallet", body: "Funds held in your Origins Travel Wallet are real money — they can be used toward any Origins booking or withdrawn back to your bank account at any time, with a 2–5 day processing window.", accent: false },
              ].map((block, i) => (
                <div key={i} className={`ori-policy-block${block.accent ? " ori-policy-block--brand" : ""}`}>
                  <p className={`ori-policy-title${block.accent ? "" : ""}`}>{block.title}</p>
                  <p className="ori-policy-desc">{block.body}</p>
                </div>
              ))}
            </div>
            <button className="ori-btn ori-btn-dark" style={{ marginTop: "1.25rem", width: "100%", justifyContent: "center", padding: "0.875rem" }} onClick={closeModal}>Got it</button>
          </div>
        </div>
      )}

      {/* Partner Modal */}
      {modal === "partner" && (
        <div className="ori-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="ori-modal">
            <button className="ori-modal-close" onClick={closeModal} aria-label="Close"><IconX size={16} /></button>
            <span className="ori-modal-pill ori-modal-pill--emerald">Partner Application</span>
            <h2 className="ori-modal-h3">List on Tour Origins</h2>
            <p className="ori-modal-subtext">We review all applications within 10 business days.</p>
            <form className="ori-form" onSubmit={(e) => { e.preventDefault(); closeModal(); }}>
              <div>
                <label className="ori-form-label">Your name / organisation</label>
                <input className="ori-input" type="text" placeholder="e.g. Wanderlust Travels" required />
              </div>
              <div>
                <label className="ori-form-label">Email</label>
                <input className="ori-input" type="email" placeholder="you@example.com" required />
              </div>
              <div>
                <label className="ori-form-label">What do you offer?</label>
                <select className="ori-input ori-select" required defaultValue="">
                  <option value="" disabled>Select…</option>
                  <option>Group tours / day trips</option>
                  <option>Short-stay accommodation</option>
                  <option>Both</option>
                </select>
              </div>
              <div>
                <label className="ori-form-label">Tell us about your experience</label>
                <textarea className="ori-input" rows={3} placeholder="Past trips, number of guests, locations…" style={{ resize: "vertical" }} />
              </div>
              <button type="submit" className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }}>
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Article Modal */}
      {modal === "article" && activeArticle && (
        <div className="ori-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="ori-modal ori-modal--wide">
            <button className="ori-modal-close" onClick={closeModal} aria-label="Close"><IconX size={16} /></button>
            <span className="ori-modal-pill ori-modal-pill--brand">Origins Journal</span>
            <h2 className="ori-modal-h3">{activeArticle.title}</h2>
            <p style={{ fontSize: "0.75rem", color: "var(--ori-stone-400)", margin: "0.25rem 0 1rem" }}>
              {activeArticle.author} \xb7 {activeArticle.readTime}
            </p>
            <p style={{ fontSize: "0.9375rem", color: "var(--ori-stone-700)", lineHeight: 1.7 }}>{activeArticle.excerpt}</p>
            <div style={{ marginTop: "1.5rem", padding: "1rem", background: "var(--ori-brand-50)", border: "1px solid rgba(249,115,22,.2)", borderRadius: "0.75rem" }}>
              <p style={{ fontWeight: 700, color: "var(--ori-brand-900)", margin: "0 0 0.5rem", fontSize: "0.875rem" }}>Full article is available to Origins members.</p>
              <button className="ori-btn ori-btn-primary ori-btn-sm" onClick={() => { closeModal(); openJoin("insider"); }}>
                Join Origins →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
