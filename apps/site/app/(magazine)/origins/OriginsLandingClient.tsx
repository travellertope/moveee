"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import ProductUserMenu from "@/components/ProductUserMenu";

/* ── Static fallback data (shown when CMS has no content yet) ────────────── */

const FALLBACK_TOURS = [
  {
    id: "1",
    title: "Idanre Hills Sunrise Hike & Cultural Walk",
    planner: "Hosted by Ondo Roamers",
    dates: "In 3 Weeks · Departs Ibadan & Akure",
    location: "Ondo State",
    price: "₦18,500",
    deposit: "Lock with ₦3,700 deposit",
    discount: "12% Member Off",
    type: "Day Trip",
    spots: "6 spots left",
    img: "",
  },
  {
    id: "2",
    title: "Ikogosi Warm Springs & Arinta Waterfall Camp",
    planner: "Hosted by Ekiti Trailblazers",
    dates: "2 Days / 1 Night · Ekiti State",
    location: "Ekiti State",
    price: "₦45,000",
    deposit: "Lock with ₦9,000 deposit",
    discount: "15% Member Off",
    type: "Weekend",
    spots: "4 spots left",
    img: "",
  },
  {
    id: "3",
    title: "Ouidah & Cotonou Coastal Road Escape",
    planner: "Hosted by WestCoast Nomads",
    dates: "3 Days · Departs Mile 2, Lagos",
    location: "Benin / Cotonou",
    price: "₦115,000",
    deposit: "Lock with ₦23,000 deposit",
    discount: "Pay Small-Small",
    type: "West Africa",
    spots: "8 spots left",
    img: "",
  },
];

const FALLBACK_STAYS = [
  {
    id: "1",
    title: "The Palms Minimalist Studio",
    location: "Yaba, Lagos",
    tier: "budget",
    tierLabel: "Under ₦25k/night",
    perks: "24/7 Inverter · Fast Wi-Fi · Aesthetic Workspace",
    price: "₦22,000 / night",
    locked: false,
  },
  {
    id: "2",
    title: "Hilltop Terracotta Loft",
    location: "Jericho, Ibadan",
    tier: "mid",
    tierLabel: "₦25k – ₦50k/night",
    perks: "Sunset Balcony · Smart TV · Free Breakfast",
    price: "₦35,000 / night",
    locked: false,
  },
  {
    id: "3",
    title: "Creekside 3-Bed Villa & Pool",
    location: "Lekki Phase 1, Lagos",
    tier: "group",
    tierLabel: "Group Staycation (6 Guests)",
    perks: "Private Pool · PS5 · Board Games Included",
    price: "₦85,000 / night (₦14k/person)",
    locked: true,
  },
];

const FALLBACK_ARTICLES = [
  {
    id: "1",
    tag: "CURATED GUIDE",
    tagStyle: "ori-article-tag--guide",
    title: "7 Aesthetic Saturday Hangouts Under ₦10,000 You Didn’t Know Existed",
    author: "Origins Editorial",
    readTime: "6 min read",
    excerpt:
      "Tired of the same loud lounges? From quiet botanical gardens to hidden pottery studios and lakeside picnics, here is your exact Saturday blueprint...",
    previewBody: "Most people think going out requires ₦50k minimum. In this issue of Moveee Origins, we mapped out 7 serene, aesthetic spots where transport, entry, and good food stay strictly under ₦10,000...",
  },
  {
    id: "2",
    tag: "COMMUNITY MEMOIR",
    tagStyle: "ori-article-tag--memoir",
    title: "\"I Took a Solo Bus to Osogbo Sacred Grove After Burning Out at Work\"",
    author: "Temi O. (Member)",
    readTime: "8 min read",
    excerpt:
      "For eight months, my life was Slack notifications and traffic. Here is what happened when I finally packed a small backpack and spent 48 hours offline...",
    previewBody: "For eight months, my life was Slack notifications, generator noise, and staring at my ceiling on Sundays. Joining Moveee Origins gave me the push to finally book a weekend out of town...",
  },
  {
    id: "3",
    tag: "TRAVEL BLUEPRINT",
    tagStyle: "ori-article-tag--blueprint",
    title: "How to Plan a 3-Day West Africa Road Trip Without Losing Your Mind",
    author: "Origins Editorial",
    readTime: "5 min read",
    excerpt:
      "Border crossing tips, realistic currency budgets, safety checklists, and the exact coastal towns worth visiting from Lagos to Cotonou and Accra...",
    previewBody: "Crossing borders in West Africa sounds intimidating until you have the right checklist. Here is our step-by-step breakdown of documents, safe transit hubs, and budget stays...",
  },
];

/* ── CMS → component shape normalisers ───────────────────────────────────── */

type TourItem = { id: string; title: string; planner: string; dates: string; location: string; price: string; deposit: string; discount: string; type: string; spots: string; img: string };
type StayItem = { id: string; title: string; location: string; tier: string; tierLabel: string; perks: string; price: string; locked: boolean };
type ArticleItem = { id: string; tag: string; tagStyle: string; title: string; author: string; readTime: string; excerpt: string; previewBody: string };

function normaliseTour(node: any): TourItem {
  return {
    id: String(node.databaseId),
    title: node.title || "",
    planner: node.tourPlanner || "",
    dates: node.tourDates || "",
    location: node.tourLocation || "",
    price: node.tourPrice || "",
    deposit: node.tourDeposit || "",
    discount: node.tourDiscount || "",
    type: node.tourType || "Day Trip",
    spots: node.tourSpots || "",
    img: node.tourFeaturedImageUrl || "",
  };
}

function normaliseStay(node: any): StayItem {
  return {
    id: String(node.databaseId),
    title: node.title || "",
    location: node.stayLocation || "",
    tier: node.stayTier || "budget",
    tierLabel: node.stayTierLabel || "",
    perks: node.stayPerks || "",
    price: node.stayPrice || "",
    locked: Boolean(node.stayLocked),
  };
}

// WP tag slugs → display label + CSS modifier for the article tag chip
const TAG_SLUG_MAP: Record<string, { label: string; style: string }> = {
  "curated-guide":    { label: "CURATED GUIDE",    style: "ori-article-tag--guide" },
  "community-memoir": { label: "COMMUNITY MEMOIR",  style: "ori-article-tag--memoir" },
  "travel-blueprint": { label: "TRAVEL BLUEPRINT",  style: "ori-article-tag--blueprint" },
};

function normaliseJournalPost(node: any): ArticleItem {
  const firstTag = node.tags?.nodes?.[0]?.slug || "";
  const tagCfg = TAG_SLUG_MAP[firstTag] ?? { label: firstTag.toUpperCase().replace(/-/g, " ") || "ORIGINS JOURNAL", style: "ori-article-tag--guide" };
  return {
    id: String(node.databaseId || node.id),
    tag: tagCfg.label,
    tagStyle: tagCfg.style,
    title: node.title || "",
    author: node.author?.node?.name || "Origins Editorial",
    readTime: node.readTime || "",
    excerpt: node.excerpt ? node.excerpt.replace(/<[^>]+>/g, "").trim() : "",
    previewBody: node.excerpt ? node.excerpt.replace(/<[^>]+>/g, "").trim() : "",
  };
}

const PILLARS = [
  {
    iconClass: "ori-pillar-icon--emerald",
    title: "Vetted Partner Tours",
    body: "No risky random Instagram planners. Book curated hikes, beach camps & road trips hosted by Moveee-verified tour partners with member discounts.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--brand",
    title: "Pay Small-Small Wallet",
    body: "Don't let lump-sum costs stop you. Lock in your seat on any vetted partner tour with a 20%–40% deposit and pay bit by bit before departure.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--amber",
    title: "Price-Filtered Short-Stays",
    body: "Stop scrolling endlessly. Browse our vetted directory of aesthetic short-lets & boutique hotels filtered strictly by your budget.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
      </svg>
    ),
  },
  {
    iconClass: "ori-pillar-icon--sky",
    title: "Moveee Origins Journal",
    body: "Get weekly insider city guides, hidden gem spotlights, and raw, inspiring travel memoirs written by fellow young explorers.",
    icon: (
      <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
      </svg>
    ),
  },
];

const FAQS = [
  {
    q: "What is included in the Free Explorer Pass (₦0)?",
    a: (
      <div className="ori-faq-answer">
        With <strong>The Daydreamer (₦0/forever)</strong>, you get <strong>unlimited access to all <em>Moveee Origins</em> articles, city blueprints, and community travel memoirs</strong>, plus access to our Vetted Partner Tours calendar (lump-sum booking) and 3 sample short-stay picks. Upgrading to <strong>Origins Insider (₦900/mo)</strong> unlocks <strong>Pay Small-Small</strong> installments and the full Short-Stay Vault with direct host contacts.
      </div>
    ),
  },
  {
    q: "How does \"Pay Small-Small\" work with Vetted Partner Tours?",
    a: (
      <div className="ori-faq-answer">
        For any Vetted Partner Tour departing at least 3 weeks out, you can lock in your seat with a 20%–40% initial deposit into your Moveee Origins Travel Wallet, then top up weekly or on payday. Your funds stay safely in escrow with The Moveee until your balance is complete 7 days before departure.
      </div>
    ),
  },
  {
    q: "What happens if I cancel or can’t complete my Pay Small-Small balance?",
    a: (
      <div className="ori-faq-answer">
        <p>We keep it fair for both you and our vetted planners:</p>
        <ul>
          <li><strong>14+ days before trip:</strong> Get <strong>100% Travel Wallet Credit</strong> (valid 12 months on any tour) or a <strong>90% cash refund</strong>.</li>
          <li><strong>7–13 days before trip:</strong> Get <strong>75% Travel Wallet Credit</strong> (or 50% cash refund).</li>
          <li><strong>Free Seat Transfer:</strong> Up to 48 hours before departure, transfer your spot to a friend or waitlist member at no cost!</li>
          <li><strong>Planner Cancellation:</strong> Instant <strong>100% cash refund</strong> or <strong>105% Wallet Credit</strong> from escrow.</li>
        </ul>
      </div>
    ),
  },
  {
    q: "How do you vet Partner Tours?",
    a: (
      <div className="ori-faq-answer">
        Before any partner planner is listed on Moveee Origins, The Moveee verifies their past trip track record, transport safety standards, emergency protocols, and transparent pricing—and negotiates exclusive member perks on your behalf.
      </div>
    ),
  },
  {
    q: "Do I have to live in Lagos to join Moveee Origins?",
    a: (
      <div className="ori-faq-answer">
        Not at all! While we host physical hangouts across major hubs (Lagos, Abuja, Ibadan, Ado-Ekiti, Port Harcourt, and South-West road trips), our <strong>vetted partner tours, Moveee Origins articles, travel memoirs, and price-filtered short-stay directory</strong> cover cities across Nigeria and West Africa.
      </div>
    ),
  },
  {
    q: "What if I want to come on a trip alone?",
    a: (
      <div className="ori-faq-answer">
        Over 70% of our members join solo! Every Moveee Origins outing and partner trip is designed with icebreakers, group games, and warm community hosts so you leave with genuine new friends.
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
type JoinTier = "daydreamer" | "insider" | "explorer" | "nomad";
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
interface OriginsLandingClientProps {
  tours?: any[];
  stays?: any[];
  journalPosts?: any[];
}

export default function OriginsLandingClient({ tours: toursProp, stays: staysProp, journalPosts: journalProp }: OriginsLandingClientProps = {}) {
  const TOURS: TourItem[] = toursProp?.length ? toursProp.map(normaliseTour) : [];
  const STAYS: StayItem[] = staysProp?.length ? staysProp.map(normaliseStay) : [];
  const ARTICLES: ArticleItem[] = journalProp?.length ? journalProp.map(normaliseJournalPost) : [];

  const router = useRouter();
  const { data: session, status: sessionStatus } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalState>("none");
  const [modalTab, setModalTab] = useState<"join" | "signin">("join");
  const [joinTier, setJoinTier] = useState<JoinTier>("insider");
  const [yearly, setYearly] = useState(false);
  const [tourFilter, setTourFilter] = useState<TourFilter>("All");
  const [stayFilter, setStayFilter] = useState<StayFilter>("All");
  const [activeArticle, setActiveArticle] = useState<ArticleItem | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  /* Join form state */
  const [joinName, setJoinName] = useState("");
  const [joinEmail, setJoinEmail] = useState("");
  const [joinCity, setJoinCity] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [joinSuccess, setJoinSuccess] = useState(false);

  /* Origins membership tier (null = not a member, string = tier slug) */
  const [originsTier, setOriginsTier] = useState<string | null>(null);

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    fetch("/api/origins/membership-status")
      .then((r) => r.json())
      .then((d) => { if (d?.tier) setOriginsTier(d.tier); })
      .catch(() => {});
  }, [sessionStatus]);

  /* Route logged-in members to dashboard; non-members to the join modal */
  const handleMemberCTA = (tier: JoinTier) => {
    if (originsTier) {
      router.push("/origins/dashboard");
    } else {
      openJoin(tier);
    }
  };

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

  const openJoin = (tier: JoinTier = "daydreamer") => {
    setJoinTier(tier);
    setJoinError("");
    setJoinSuccess(false);
    setModalTab("join");
    // Pre-fill the form from the active session so logged-in users don't retype their details
    if (session?.user) {
      const u = session.user as any;
      if (!joinName && (u.name || u.displayName)) setJoinName(u.displayName || u.name || "");
      if (!joinEmail && u.email) setJoinEmail(u.email);
    }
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

      // Free tier: no checkout needed — just show success
      if (joinTier === "daydreamer") {
        setJoinLoading(false);
        setJoinSuccess(true);
        return;
      }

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
    daydreamer: "₦0",
    insider: "₦900",
    explorer: "₦3,500",
    nomad: "₦15,000",
  };
  const tierYearly: Record<JoinTier, string> = {
    daydreamer: "₦0",
    insider: "₦9,000",
    explorer: "₦35,000",
    nomad: "₦145,000",
  };
  const tierLabel: Record<JoinTier, string> = {
    daydreamer: "Daydreamer (Free Pass)",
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-black.png" alt="Moveee" className="ori-nav-logo-img" />
          </Link>

          <ul className="ori-nav-links">
            <li><a href="#why-join">Why Join</a></li>
            <li><a href="#tours">Vetted Tours</a></li>
            <li><a href="#stays">Short-Stay Vault</a></li>
            <li><a href="#journal">Origins Journal</a></li>
            <li><a href="#pricing">Membership</a></li>
          </ul>

          <div className="ori-nav-cta">
            {sessionStatus !== "loading" && session?.user ? (
              <ProductUserMenu
                extraLink={{ label: "Origins Dashboard", href: "/origins/dashboard" }}
                className="ori-nav-pum"
              />
            ) : (
              <button className="ori-btn ori-btn-dark" onClick={() => openJoin("daydreamer")}>
                Join Free
              </button>
            )}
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
            <a href="#why-join" onClick={() => setMobileMenuOpen(false)}>Why Join</a>
            <a href="#tours" onClick={() => setMobileMenuOpen(false)}>Vetted Partner Tours</a>
            <a href="#stays" onClick={() => setMobileMenuOpen(false)}>Short-Stay Vault</a>
            <a href="#journal" onClick={() => setMobileMenuOpen(false)}>Origins Journal</a>
            <a href="#pricing" onClick={() => setMobileMenuOpen(false)}>Membership Tiers</a>
            {session?.user ? (
              <Link
                href="/origins/dashboard"
                style={{ display: "block", padding: "0.625rem 0", fontWeight: 700, color: "var(--ori-brand-deep)", fontSize: "1rem", textDecoration: "none" }}
                onClick={() => setMobileMenuOpen(false)}
              >
                My Dashboard →
              </Link>
            ) : (
              <button
                style={{ background: "none", border: "none", cursor: "pointer", textAlign: "left", padding: "0.625rem 0", fontWeight: 700, color: "var(--ori-brand-deep)", fontFamily: "inherit", fontSize: "1rem" }}
                onClick={() => { setMobileMenuOpen(false); openJoin("daydreamer"); }}
              >
                Join Free →
              </button>
            )}
          </div>
        )}
      </nav>

      {/* ── Hero ── */}
      <section className="ori-hero">
        <div className="ori-hero-inner">
          <div>
            <h1 className="ori-hero-h1">
              Life is too big to live between your{" "}
              <em>bedroom</em>{" "}
              and your{" "}
              <em>desk.</em>
            </h1>

            <p className="ori-hero-lead">
              Break free from the monotonous <strong>&ldquo;work, eat, scroll, sleep&rdquo;</strong> cycle. Join <strong>Moveee Origins</strong>—the discovery &amp; exploration club giving young people the freedom and power to stop dreaming about travel and actually go.
            </p>

            <div className="ori-hero-ctas">
              <button className="ori-btn ori-btn-primary" onClick={() => openJoin("daydreamer")}>
                Join Now Free
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
              <a href="#pricing" className="ori-btn ori-btn-outline">
                Compare Plans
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
              <span>Joined by <strong>420+ young explorers</strong> tired of staying indoors.</span>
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
                  Ikogosi Warm Springs &amp; Arinta Waterfall
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--ori-stone-500)", marginTop: "0.25rem" }}>
                  Lock seat with ₦9,000 deposit · Ekiti Trailblazers
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Why Join (dark) ── */}
      <section className="ori-problem" id="why-join">
        <div className="ori-section-inner">
          <div className="ori-problem-heading">
            <h2 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 700, lineHeight: 1.15, margin: "0 0 1rem", color: "white" }}>
              There are insane spots 30 minutes from your house you&apos;ve never seen.
            </h2>
            <p style={{ color: "rgba(253,251,247,.65)", fontSize: "1.0625rem", lineHeight: 1.65, maxWidth: "40rem", margin: "0 auto" }}>
              Not because you hate fun—but because adulting is exhausting, lump-sum trip bills hit hard, and the group chat never leaves the planning stage.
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
      {TOURS.length > 0 && <section className="ori-section" id="tours">
        <div className="ori-section-inner">
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginBottom: "2rem" }}>
            <div>
              <h2 className="ori-section-h2">Vetted Partner Tours</h2>
              <p className="ori-section-lead">We audit independent tour planners for safety and transparency—and let you lock in your seat with a <strong>Pay Small-Small</strong> deposit held safely in escrow until trip week.</p>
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
                    <IconShield size={12} /> Vetted Partner
                  </div>
                  <div className="ori-card-discount-badge">{tour.discount}</div>
                </div>
                <div className="ori-card-body">
                  <p className="ori-card-planner">{tour.planner}</p>
                  <h3 className="ori-card-title">{tour.title}</h3>
                  <div className="ori-card-date">
                    <IconCal size={12} />
                    {tour.dates}
                  </div>
                  <div className="ori-deposit-box">
                    <IconWallet size={12} />
                    {tour.deposit}
                  </div>
                  <div className="ori-card-footer">
                    <div>
                      <div className="ori-card-price">{tour.price}</div>
                      <div className="ori-card-spots">{tour.spots}</div>
                    </div>
                    <button className="ori-card-cta-btn" onClick={() => handleMemberCTA("insider")}>{originsTier ? "View Dashboard" : "Book Trip"}</button>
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
                How Installments &amp; Refunds Work
              </h3>
              <button style={{ background: "none", border: "none", color: "var(--ori-brand-deep)", fontWeight: 700, cursor: "pointer", fontSize: "0.875rem", fontFamily: "inherit", padding: 0 }} onClick={() => setModal("policy")}>
                View Full Refund &amp; Escrow Rules →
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
                Are you an independent tour planner?
              </p>
              <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", margin: 0 }}>
                Apply to get Moveee-vetted, offer Pay Small-Small via our escrow, and reach 420+ active young travelers.
              </p>
            </div>
            <button className="ori-partner-callout-btn" onClick={() => setModal("partner")}>
              Apply as a Partner →
            </button>
          </div>
        </div>
      </section>}

      {/* ── Short-Stay Vault ── */}
      {STAYS.length > 0 && <section className="ori-section ori-section--alt" id="stays">
        <div className="ori-section-inner">
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", marginBottom: "2rem" }}>
            <div>
              <h2 className="ori-section-h2">The Vetted Short-Stay Vault</h2>
              <p className="ori-section-lead">Test-drive our price-point filter. Every stay is inspected for safety, aesthetics, power, and honest pricing—updated weekly for members.</p>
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
                    {stay.locked && !originsTier ? (
                      <button className="ori-stay-lock-btn" onClick={() => handleMemberCTA("explorer")}>
                        <IconLock size={12} /> Unlock
                      </button>
                    ) : (
                      <button className="ori-card-cta-btn" onClick={() => handleMemberCTA("explorer")}>{originsTier ? "View Dashboard" : "View Stay"}</button>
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
                <p style={{ fontWeight: 700, fontSize: "1rem", color: "var(--ori-forest-950)", margin: "0 0 0.25rem" }}>Want direct host contacts + 150+ vetted stays across Nigeria?</p>
                <p style={{ fontSize: "0.875rem", color: "var(--ori-stone-600)", margin: 0 }}>Unlock the full live database &amp; member discounts starting at just ₦900/month.</p>
              </div>
            </div>
            <button className="ori-btn ori-btn-primary ori-btn-sm" style={{ borderRadius: "0.75rem", padding: "0.75rem 1.25rem", whiteSpace: "nowrap", flexShrink: 0 }} onClick={() => handleMemberCTA("insider")}>
              {originsTier ? "Go to Dashboard" : "Unlock Full Directory"}
            </button>
          </div>
        </div>
      </section>}

      {/* ── Origins Journal ── */}
      {ARTICLES.length > 0 && <section className="ori-section" id="journal">
        <div className="ori-section-inner">
          <div style={{ marginBottom: "2rem" }}>
            <h2 className="ori-section-h2">Guides That Spark Action. Memoirs That Move You.</h2>
            <p className="ori-section-lead">Every single <em>Moveee Origins</em> city blueprint, hidden gem guide, and community travel memoir is completely free when you join — no payment needed.</p>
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
                    Read Sample Excerpt
                    <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {/* ── Pricing ── */}
      <section className="ori-section ori-section--alt" id="pricing">
        <div className="ori-section-inner">
          <div style={{ textAlign: "center", marginBottom: "0.5rem" }}>
            <span style={{ display: "inline-block", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ori-brand-deep)", marginBottom: "0.5rem" }}>Free Forever or Upgrade Anytime</span>
            <h2 style={{ fontFamily: "\"Fraunces\", serif", fontSize: "clamp(1.75rem, 3.5vw, 2.5rem)", fontWeight: 700, color: "var(--ori-forest-950)", margin: "0 0 0.5rem", lineHeight: 1.2 }}>
              Start Free, or Unlock Full Perks for Less Than a Shawarma.
            </h2>
            <p style={{ fontSize: "0.9375rem", color: "var(--ori-stone-600)" }}>Read all articles and memoirs free forever — or upgrade from ₦900/mo whenever you&apos;re ready for Pay Small-Small &amp; the Short-Stay Vault.</p>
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
            {/* Daydreamer — Free Pass */}
            <div className="ori-tier-card ori-tier-card--daydreamer">
              <div>
                <span style={{ display: "inline-block", fontSize: "0.6875rem", fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", padding: "0.25rem 0.625rem", borderRadius: "9999px", background: "rgb(209,250,229)", color: "rgb(6,95,70)", marginBottom: "0.75rem" }}>
                  Free Explorer Pass
                </span>
                <p className="ori-tier-name">The Daydreamer</p>
                <p className="ori-tier-desc">Unlimited guides, stories &amp; community memoirs at zero cost.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">₦0</span>
                  <span className="ori-tier-period">/forever</span>
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Unlimited Moveee Origins articles & city blueprints",
                    "Full community travel memoirs & essays (plus publish yours)",
                    "Vetted Partner Tours calendar (lump-sum booking)",
                    "Preview 3 sample picks in the Short-Stay Vault",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "rgb(5,150,105)", flexShrink: 0, marginTop: "0.0625rem" }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--daydreamer" onClick={() => handleMemberCTA("daydreamer")}>
                {originsTier ? "Go to Dashboard" : "Join Free Forever"}
              </button>
            </div>

            {/* Insider */}
            <div className="ori-tier-card ori-tier-card--insider">
              <span className="ori-tier-popular-badge">Most Popular Entry</span>
              <div>
                <p className="ori-tier-name">The Origins Insider</p>
                <p className="ori-tier-desc">Perfect for students, corpers &amp; curious minds ready to get inspired.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">{yearly ? "₦9,000" : "₦900"}</span>
                  <span className="ori-tier-period">/{yearly ? "year" : "month"}</span>
                  {yearly && <p className="ori-tier-subnote">Save ₦1,800 vs monthly</p>}
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Full access to Vetted Partner Tours Calendar",
                    "Standard Pay Small-Small (40% deposit) on tours",
                    "Unlimited Moveee Origins Articles & travel memoirs",
                    "Access to Price-Filtered Short-Stay Directory (Budget & Mid-range)",
                    "Entry into the Moveee Origins Community Channel",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-brand)", flexShrink: 0, marginTop: "0.0625rem" }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--insider" onClick={() => handleMemberCTA("insider")}>
                {originsTier ? "Go to Dashboard" : "Start as an Insider"}
              </button>
            </div>

            {/* City Explorer */}
            <div className="ori-tier-card ori-tier-card--explorer">
              <div>
                <p className="ori-tier-name">The City Explorer</p>
                <p className="ori-tier-desc">For weekend adventurers who book staycations &amp; want VIP perks.</p>
                <div className="ori-tier-price-row">
                  <span className="ori-tier-price">{yearly ? "₦35,000" : "₦3,500"}</span>
                  <span className="ori-tier-period">/{yearly ? "year" : "month"}</span>
                  {yearly && <p className="ori-tier-subnote">Save ₦7,000 vs monthly</p>}
                </div>
                <ul className="ori-tier-features">
                  {[
                    "Everything in Origins Insider",
                    "VIP Pay Small-Small: Lock tours with just 20% down & 0% installment fee",
                    "Up to 15% Member Discount on Vetted Partner Tours",
                    "Full VIP Short-Stay Vault + direct host contacts",
                    "48-Hour Early Bird Access to limited-spot road trips",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-forest-900)", flexShrink: 0, marginTop: "0.0625rem" }} className="ori-tier-feature-check" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--explorer" onClick={() => handleMemberCTA("explorer")}>
                {originsTier ? "Go to Dashboard" : "Become a City Explorer"}
              </button>
            </div>

            {/* All-Access Nomad */}
            <div className="ori-tier-card ori-tier-card--nomad">
              <div>
                <p className="ori-tier-name">All-Access Nomad</p>
                <p className="ori-tier-desc">Automatic monthly experiences without lifting a finger to plan.</p>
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
                    "1 Free Local Micro-Adventure every quarter",
                    "Free entry to Secret Pop-Up Hangouts & bonfires",
                    "Physical Explorer Passport & welcome merch kit",
                    "Priority VIP seating on interstate & global trips",
                  ].map((f, i) => (
                    <li key={i} className="ori-tier-feature">
                      <IconCheck size={14} style={{ color: "var(--ori-brand)", flexShrink: 0, marginTop: "0.0625rem" }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="ori-tier-cta ori-tier-cta--nomad" onClick={() => handleMemberCTA("nomad")}>
                {originsTier ? "Go to Dashboard" : "Go All-Access"}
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
              Questions Before You Pack?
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-white.png" alt="Moveee" className="ori-footer-logo-img" />
          </div>
          <div className="ori-footer-links">
            <button onClick={() => setModal("policy")}>Cancellation &amp; Escrow Policy</button>
            <button onClick={() => setModal("partner")}>Partner with Us</button>
            <Link href="/origins/dashboard" style={{ color: "rgba(168,162,158,1)", textDecoration: "underline" }}>Member Dashboard</Link>
            <Link href="/" style={{ color: "rgba(168,162,158,1)", textDecoration: "underline" }}>Moveee Magazine</Link>
            <span>© 2026 Moveee Origins by The Moveee.</span>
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

            {/* Only show the tab switcher when the user is NOT already logged in */}
            {!joinSuccess && !siSuccess && !session?.user && (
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
                    You’re in as a <strong>{tierLabel[joinTier]}</strong>. Check your email for a sign-in link to access your dashboard.
                  </p>
                  {joinTier === "daydreamer" ? (
                    <Link href="/signin?redirect=/origins/dashboard" className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem", textDecoration: "none" }}>
                      Sign In to Your Dashboard →
                    </Link>
                  ) : (
                    <button className="ori-btn ori-btn-dark" style={{ width: "100%", justifyContent: "center", padding: "0.875rem" }} onClick={closeModal}>Done</button>
                  )}
                </div>
              ) : (
                <>
                  <span className="ori-modal-pill ori-modal-pill--brand">Joining as {tierLabel[joinTier]}</span>
                  <h2 className="ori-modal-h3">Join Moveee Origins</h2>
                  <p className="ori-modal-subtext">
                    {joinTier === "daydreamer" ? "₦0 — free forever. No card required." : yearly ? `${tierYearly[joinTier]}/year — billed annually.` : `${tierMonthly[joinTier]}/month — cancel any time.`}
                  </p>

                  <div style={{ display: "flex", gap: "0.375rem", margin: "1rem 0", flexWrap: "wrap" }}>
                    {(["daydreamer", "insider", "explorer", "nomad"] as JoinTier[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setJoinTier(t)}
                        style={{ flex: "1 1 auto", minWidth: "4.5rem", padding: "0.5rem 0.25rem", borderRadius: "0.75rem", border: joinTier === t ? "2px solid var(--ori-brand)" : "1px solid rgba(28,25,23,0.15)", background: joinTier === t ? "var(--ori-brand-50)" : "#fff", color: joinTier === t ? "var(--ori-brand-900)" : "var(--ori-stone-700)", fontWeight: 700, fontSize: "0.6875rem", cursor: "pointer", lineHeight: 1.3, textAlign: "center", fontFamily: "inherit" }}
                      >
                        {tierLabel[t].replace(" (Free Pass)", "")}
                        <div style={{ fontWeight: 400, opacity: 0.8, marginTop: "0.125rem" }}>{t === "daydreamer" ? "Free" : `${tierMonthly[t]}/mo`}</div>
                      </button>
                    ))}
                  </div>

                  {session?.user && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 0.75rem", background: "rgba(5,150,105,.08)", border: "1px solid rgba(5,150,105,.2)", borderRadius: "0.5rem", marginBottom: "0.75rem" }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgb(5,150,105)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                      <span style={{ fontSize: "0.75rem", color: "rgb(4,120,87)", fontWeight: 500 }}>Signed in as {(session.user as any).email}</span>
                    </div>
                  )}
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
                      {joinLoading ? "Setting up your account…" : joinTier === "daydreamer" ? "Join Now Free →" : `Join as ${tierLabel[joinTier]}`}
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
                { title: "What happens if a trip is cancelled by Origins?", body: "If Moveee Origins cancels a trip, you receive a full refund of all amounts paid within 7 business days — no deductions, no credit-only nonsense.", accent: true },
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
            <h2 className="ori-modal-h3">List on Moveee Origins</h2>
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
            <p style={{ fontSize: "0.9375rem", color: "var(--ori-stone-700)", lineHeight: 1.7 }}>{activeArticle.previewBody}</p>
            <div style={{ marginTop: "1.5rem", padding: "1rem", background: "var(--ori-brand-50)", border: "1px solid rgba(249,115,22,.2)", borderRadius: "0.75rem" }}>
              <p style={{ fontWeight: 700, color: "var(--ori-brand-900)", margin: "0 0 0.5rem", fontSize: "0.875rem" }}>Full article is available to Origins members.</p>
              {session?.user ? (
                <Link href="/origins/dashboard" className="ori-btn ori-btn-primary ori-btn-sm" onClick={closeModal} style={{ textDecoration: "none" }}>
                  Go to Dashboard →
                </Link>
              ) : (
                <button className="ori-btn ori-btn-primary ori-btn-sm" onClick={() => { closeModal(); openJoin("insider"); }}>
                  Join Origins →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
