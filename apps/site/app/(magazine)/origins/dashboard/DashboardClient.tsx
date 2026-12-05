"use client";

import { useState, useCallback } from "react";

// ── Types ────────────────────────────────────────────────────────────────

interface WalletData {
  balance_kobo: number;
  locked_kobo: number;
  stamps: number;
  tier: "daydreamer" | "insider" | "explorer" | "nomad";
  deposit_rate: number;
  discount_pct: number;
}

interface Booking {
  id: number;
  tour_title: string;
  planner: string;
  departure_date: string | null;
  balance_deadline: string | null;
  total_price_kobo: number;
  paid_kobo: number;
  status: string;
  departure_string: string;
}

interface LedgerEntry {
  id: number;
  type: string;
  amount_kobo: number;
  source: string;
  description: string;
  created_at: string;
}

interface TourJourney {
  id: string;
  title: string;
  slug: string;
  journeyPrice?: string;
  journeyDates?: string;
  journeyLocation?: string;
  journeyPlanner?: string;
  featuredImage?: { node?: { sourceUrl?: string } };
}

interface Props {
  userId: number;
  displayName: string;
  initials: string;
  wallet: WalletData | null;
  bookings: Booking[];
  ledger: LedgerEntry[];
  tours: TourJourney[];
}

// ── Helpers ────────────────────────────────────────────────────────────

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

function fmt(kobo: number) {
  return "₦" + Math.round(kobo / 100).toLocaleString("en-NG");
}

function pct(paid: number, total: number) {
  if (!total) return 0;
  return Math.min(100, Math.round((paid / total) * 100));
}

const TIER_LABELS: Record<string, string> = {
  daydreamer: "Free Explorer Pass",
  insider: "Origins Insider",
  explorer: "City Explorer",
  nomad: "All-Access Nomad",
};

// ── Svgs (inline, tiny) ────────────────────────────────────────────────

const WalletIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 12V22H4V12"/>
    <path d="M22 7H2v5h20V7z"/>
    <path d="M12 22V7"/>
    <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/>
    <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>
  </svg>
);
const MapIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/>
    <line x1="9" y1="3" x2="9" y2="18"/>
    <line x1="15" y1="6" x2="15" y2="21"/>
  </svg>
);
const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);
const BookIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
);
const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    <path d="m9 12 2 2 4-4"/>
  </svg>
);
const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="10"/>
    <path d="m9 12 2 2 4-4"/>
  </svg>
);
const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <line x1="12" y1="5" x2="12" y2="19"/>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const ArrowRightIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <line x1="5" y1="12" x2="19" y2="12"/>
    <polyline points="12 5 19 12 12 19"/>
  </svg>
);
const CopyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>
);
const XIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <line x1="18" y1="6" x2="6" y2="18"/>
    <line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);
const CompassIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="10"/>
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
  </svg>
);

// ── Short-stay data (static for phase 1) ───────────────────────────────

const STAYS = [
  { tier: "budget" as const, tierLabel: "Under ₦25k/night", name: "The Palms Minimalist Studio", loc: "Yaba, Lagos • ₦22,000/night", desc: "24/7 Inverter, Starlink Wi-Fi, Ring Light & Aesthetic Workspace.", code: "+234 800 555 0192 (Code: MOVEEE10)" },
  { tier: "mid" as const, tierLabel: "₦25k – ₦50k/night", name: "Hilltop Terracotta Loft", loc: "Jericho, Ibadan • ₦35,000/night (Free Breakfast)", desc: "Sunset terrace view, Smart TV, serene gated estate.", code: "+234 800 555 0144 (Code: ORIGINSVIP)" },
  { tier: "group" as const, tierLabel: "Group Staycation", name: "Creekside 3-Bed Villa & Pool", loc: "Lekki Phase 1 • ₦85,000/night", desc: "Private pool, PS5 console, snooker board & 24/7 power.", code: "+234 800 555 0188 (Code: MOVEEEGROUP)" },
];

// ── Main component ─────────────────────────────────────────────────────

export default function DashboardClient({ userId, displayName, initials, wallet: initWallet, bookings: initBookings, ledger: initLedger, tours }: Props) {
  const [activeTab, setActiveTab] = useState<"wallet" | "tours" | "stays" | "journal">("wallet");
  const [wallet, setWallet] = useState(initWallet);
  const [bookings, setBookings] = useState(initBookings);
  const [ledger, setLedger] = useState(initLedger);
  const [toast, setToast] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  // Modal state
  const [fundModal, setFundModal] = useState(false);
  const [topupModal, setTopupModal] = useState<{ booking: Booking | null }>({ booking: null });
  const [manageModal, setManageModal] = useState<{ booking: Booking | null }>({ booking: null });
  const [policyModal, setPolicyModal] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3200);
  }, []);

  const refreshWallet = async () => {
    try {
      const r = await fetch(`${WP_URL}/wp-json/culture/v1/origins/wallet?user_id=${userId}`, { cache: "no-store" });
      if (r.ok) setWallet(await r.json());
      const rb = await fetch(`${WP_URL}/wp-json/culture/v1/origins/bookings?user_id=${userId}`, { cache: "no-store" });
      if (rb.ok) { const d = await rb.json(); setBookings(d.bookings ?? []); }
      const rl = await fetch(`${WP_URL}/wp-json/culture/v1/origins/wallet/history?user_id=${userId}&per_page=10`, { cache: "no-store" });
      if (rl.ok) { const d = await rl.json(); setLedger(d.entries ?? []); }
    } catch { /* non-fatal */ }
  };

  const depositRate = wallet?.deposit_rate ?? 40;
  const discountPct = wallet?.discount_pct ?? 0;
  const tierLabel = TIER_LABELS[wallet?.tier ?? "insider"] ?? "Origins Insider";

  // ── Tabs ──

  const TABS = [
    { id: "wallet",  label: "Travel Wallet & Bookings", Icon: WalletIcon },
    { id: "tours",   label: "Book Vetted Tours",        Icon: MapIcon },
    { id: "stays",   label: "Short-Stay Vault",         Icon: HomeIcon },
    { id: "journal", label: "Moveee Origins Journal",   Icon: BookIcon },
  ] as const;

  // ── Ledger helpers ──

  function ledgerClass(type: string) {
    if (type === "credit" || type === "cancellation_credit") return "ori-ledger-amount--credit";
    if (type === "debit") return "ori-ledger-amount--debit";
    return "ori-ledger-amount--escrow";
  }
  function ledgerPrefix(type: string) {
    if (type === "debit") return "−";
    return "+";
  }
  function ledgerSuffix(type: string) {
    if (type === "escrow_lock") return " (Escrow)";
    if (type === "cancellation_credit") return " (Credit)";
    if (type === "credit") return " (Wallet)";
    return "";
  }

  return (
    <div className="ori-shell">
      {/* ── Header ── */}
      <header className="ori-header">
        <div className="ori-header-inner">
          <a href="/origins" className="ori-brand">
            <div className="ori-brand-icon"><CompassIcon /></div>
            <div>
              <span className="ori-brand-name">Moveee Origins</span>
              <span className="ori-brand-sub">Member Portal</span>
            </div>
          </a>
          <div className="ori-user-pill">
            <div className="ori-user-avatar">{initials}</div>
            <div>
              <div className="ori-user-name">{displayName}</div>
              <div className="ori-user-tier">{tierLabel}</div>
            </div>
          </div>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="ori-main">
        {/* Tabs */}
        <nav className="ori-tabs" aria-label="Dashboard sections">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              className={`ori-tab ${activeTab === id ? "ori-tab--active" : "ori-tab--idle"}`}
              onClick={() => setActiveTab(id as typeof activeTab)}
              aria-selected={activeTab === id}
            >
              <Icon />{label}
            </button>
          ))}
        </nav>

        {/* ── Wallet & Bookings panel ── */}
        <div className={`ori-panel ${activeTab === "wallet" ? "ori-panel--active" : ""}`}>
          {wallet?.tier === "daydreamer" && (
            <div className="ori-gate-banner">
              <div className="ori-gate-banner-inner">
                <div className="ori-gate-banner-icon"><ShieldIcon /></div>
                <div>
                  <div className="ori-gate-banner-title">Free Explorer Pass — No Wallet Needed</div>
                  <div className="ori-gate-banner-body">Your Daydreamer plan gives you full access to Origins articles, community memoirs, and the tour calendar. Upgrade to Insider (₦900/month) to unlock Pay Small-Small installment bookings, the Escrow-Protected Travel Wallet, and the full Short-Stay Vault.</div>
                </div>
              </div>
              <a href="/origins#pricing" className="ori-btn-upgrade">Upgrade to Insider from ₦900/mo →</a>
            </div>
          )}
          {wallet?.tier !== "daydreamer" && <><div className="ori-wallet-grid">
            {/* Escrow card */}
            <div className="ori-escrow-card">
              <div>
                <div className="ori-escrow-top">
                  <div>
                    <div className="ori-escrow-badge"><ShieldIcon />Escrow-Protected Wallet</div>
                    <div className="ori-escrow-label">Available Travel Wallet Credit</div>
                    <div className="ori-escrow-amount">{wallet ? fmt(wallet.balance_kobo) : "₦0"}</div>
                  </div>
                  <button className="ori-add-funds-btn" onClick={() => setFundModal(true)}>
                    <PlusIcon />Add Funds
                  </button>
                </div>
              </div>
              <div className="ori-escrow-bottom">
                <div>
                  <span className="ori-escrow-stat-label">Locked in Trips</span>
                  <span className="ori-escrow-stat-val">{wallet ? fmt(wallet.locked_kobo) : "₦0"}</span>
                </div>
                <div>
                  <span className="ori-escrow-stat-label">Deposit Rate</span>
                  <span className="ori-escrow-stat-val ori-escrow-stat-val--brand">{depositRate}% Down{depositRate === 20 ? " (VIP)" : ""}</span>
                </div>
                <div>
                  <span className="ori-escrow-stat-label">Explorer Stamps</span>
                  <span className="ori-escrow-stat-val ori-escrow-stat-val--emerald">{wallet?.stamps ?? 0} / 5 Trips</span>
                </div>
              </div>
            </div>

            {/* Policy card */}
            <div className="ori-policy-card">
              <div>
                <div className="ori-policy-eyebrow">
                  Pay Small-Small Rules
                  <button className="ori-policy-link" onClick={() => setPolicyModal(true)}>Full Policy</button>
                </div>
                <div className="ori-policy-title">Flexible Seat Protection</div>
                <ul className="ori-policy-list">
                  <li className="ori-policy-item"><CheckIcon /><span><strong>14+ Days Out:</strong> Cancel for 100% Travel Wallet Credit or 90% cash refund.</span></li>
                  <li className="ori-policy-item"><CheckIcon /><span><strong>Pass Your Seat:</strong> Transfer your spot to a friend up to 48 hrs before departure for free.</span></li>
                  <li className="ori-policy-item"><CheckIcon /><span><strong>100% Planner Guarantee:</strong> Instant cash refund if partner cancels.</span></li>
                </ul>
              </div>
              <button className="ori-browse-btn" onClick={() => setActiveTab("tours")}>
                Browse More Vetted Partner Tours<ArrowRightIcon />
              </button>
            </div>
          </div>

          {/* Active bookings */}
          <div className="ori-section-header">
            <h2 className="ori-section-title">Your Active Installment Bookings</h2>
            <span className="ori-section-note">Complete balance 7 days before departure</span>
          </div>
          <div className="ori-bookings-grid">
            {bookings.length === 0 ? (
              <div className="ori-empty-bookings">
                <span className="ori-empty-title">No active installment bookings yet.</span>
                <button className="ori-empty-cta" onClick={() => setActiveTab("tours")}>Explore Vetted Partner Tours</button>
              </div>
            ) : bookings.map((b) => {
              const paid = pct(b.paid_kobo, b.total_price_kobo);
              const remaining = Math.max(0, b.total_price_kobo - b.paid_kobo);
              const isFull = remaining === 0;
              return (
                <div key={b.id} className="ori-booking-card">
                  <div className="ori-bcard-top">
                    <div>
                      <div className="ori-bcard-planner">{b.planner} • Escrow Protected</div>
                      <div className="ori-bcard-title">{b.tour_title}</div>
                      <div className="ori-bcard-dates">
                        {b.departure_string || (b.departure_date ? `Departs ${b.departure_date}` : "Dates TBA")}
                        {b.balance_deadline ? ` • Balance due ${b.balance_deadline}` : ""}
                      </div>
                    </div>
                    <span className={`ori-bcard-badge ${isFull ? "ori-bcard-badge--paid" : "ori-bcard-badge--partial"}`}>
                      {isFull ? "Fully Paid" : `${paid}% Paid`}
                    </span>
                  </div>
                  <div className="ori-progress-wrap">
                    <div className="ori-progress-row">
                      <span>Paid: {fmt(b.paid_kobo)} of {fmt(b.total_price_kobo)}</span>
                      <span>Remaining: {fmt(remaining)}</span>
                    </div>
                    <div className="ori-progress-track">
                      <div className="ori-progress-fill" style={{ width: `${paid}%` }} />
                    </div>
                  </div>
                  {!isFull && (
                    <div className="ori-bcard-actions">
                      <button className="ori-btn-topup" onClick={() => setTopupModal({ booking: b })}>
                        Pay Installment
                      </button>
                      <button className="ori-btn-manage" onClick={() => setManageModal({ booking: b })}>
                        Manage Seat
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ledger */}
          <div className="ori-ledger-card">
            <div className="ori-ledger-title">Escrow & Wallet Activity</div>
            {ledger.length === 0 ? (
              <div className="ori-ledger-empty">No wallet activity yet. Add funds or book a tour to get started.</div>
            ) : (
              <div className="ori-ledger-list">
                {ledger.map((e) => (
                  <div key={e.id} className="ori-ledger-item">
                    <div>
                      <div className="ori-ledger-desc">{e.description}</div>
                      <div className="ori-ledger-date">{e.created_at.slice(0, 10)}</div>
                    </div>
                    <div className={`ori-ledger-amount ${ledgerClass(e.type)}`}>
                      {ledgerPrefix(e.type)}{fmt(e.amount_kobo)}{ledgerSuffix(e.type)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </>}
        </div>

        {/* ── Vetted Tours panel ── */}
        <div className={`ori-panel ${activeTab === "tours" ? "ori-panel--active" : ""}`}>
          <div className="ori-tours-header">
            <h2 className="ori-tours-heading">Vetted Partner Tours</h2>
            <p className="ori-tours-sub">
              Lock your seat today with a Pay Small-Small deposit. Your {tierLabel} tier applies {depositRate}% deposit
              {discountPct > 0 ? ` and ${discountPct}% discount` : ""} automatically.
            </p>
          </div>
          <div className="ori-tours-grid">
            {tours.length === 0 ? (
              <p style={{ color: "#78716c", fontSize: "0.9rem" }}>Tours are being curated. Check back soon.</p>
            ) : tours.map((t) => {
              const rawPrice = t.journeyPrice ? parseInt(t.journeyPrice.replace(/[^0-9]/g, ""), 10) || 0 : 0;
              const discounted = discountPct > 0 && rawPrice > 0 ? Math.round(rawPrice * (1 - discountPct / 100)) : rawPrice;
              const deposit = discounted > 0 ? Math.round(discounted * depositRate / 100) : null;
              return (
                <div key={t.id} className="ori-tour-card">
                  <div className="ori-tour-img">
                    {t.featuredImage?.node?.sourceUrl && (
                      <img src={t.featuredImage.node.sourceUrl} alt={t.title} loading="lazy" />
                    )}
                  </div>
                  <div className="ori-tour-body">
                    <div className="ori-tour-planner">{t.journeyPlanner ?? "Moveee Origins"}</div>
                    <div className="ori-tour-title">{t.title}</div>
                    {t.journeyDates && <div className="ori-tour-date">{t.journeyDates}{t.journeyLocation ? ` • ${t.journeyLocation}` : ""}</div>}
                    <div className="ori-tour-price">
                      <span className="ori-tour-price-base">
                        {discounted > 0 ? `₦${discounted.toLocaleString("en-NG")}` : (t.journeyPrice ?? "Price TBA")}
                      </span>
                      {discountPct > 0 && rawPrice > 0 && (
                        <span className="ori-tour-price-note" style={{ textDecoration: "line-through" }}>
                          ₦{rawPrice.toLocaleString("en-NG")}
                        </span>
                      )}
                    </div>
                    {deposit !== null && (
                      <div className="ori-tour-deposit-row">
                        <span>Pay Small-Small Deposit</span>
                        <span>₦{deposit.toLocaleString("en-NG")} ({depositRate}%)</span>
                      </div>
                    )}
                    <a href={`/journeys/${t.slug}`} className="ori-book-btn" style={{ display: "block", textAlign: "center", textDecoration: "none" }}>
                      View & Book →
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Short-Stay Vault panel ── */}
        <div className={`ori-panel ${activeTab === "stays" ? "ori-panel--active" : ""}`}>
          <div className="ori-tours-header">
            <div style={{ fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#065f46", marginBottom: 6 }}>
              {wallet?.tier === "daydreamer" ? "Free Preview — 3 Sample Picks" : "Unlocked Member Directory"}
            </div>
            <h2 className="ori-tours-heading">Vetted Short-Stay Vault</h2>
            <p className="ori-tours-sub">
              {wallet?.tier === "daydreamer"
                ? "Here's a preview of what's inside. Upgrade to Insider to unlock all picks and copy verified contact & discount codes."
                : "Filter by nightly rate and copy verified contact & discount codes directly."}
            </p>
          </div>
          <div className="ori-vault-grid">
            {(wallet?.tier === "daydreamer" ? STAYS.slice(0, 3) : STAYS).map((s) => (
              <div key={s.name} className={`ori-stay-card${wallet?.tier === "daydreamer" ? " ori-stay-card--locked" : ""}`}>
                <div>
                  <span className={`ori-stay-tier ori-stay-tier--${s.tier}`}>{s.tierLabel}</span>
                  <div className="ori-stay-name">{s.name}</div>
                  <div className="ori-stay-loc">{s.loc}</div>
                  <div className="ori-stay-desc">{s.desc}</div>
                </div>
                {wallet?.tier === "daydreamer" ? (
                  <a href="/origins#pricing" className="ori-copy-btn ori-copy-btn--locked">
                    <ShieldIcon />Upgrade to Unlock Contact & Code
                  </a>
                ) : (
                  <button
                    className="ori-copy-btn"
                    onClick={async () => {
                      try { await navigator.clipboard.writeText(s.code); } catch { /* blocked */ }
                      showToast("Contact & discount code copied!");
                    }}
                  >
                    <CopyIcon />Copy Host Contact & Discount
                  </button>
                )}
              </div>
            ))}
          </div>
          {wallet?.tier === "daydreamer" && (
            <div style={{ marginTop: 20, textAlign: "center" }}>
              <a href="/origins#pricing" className="ori-btn-upgrade">Unlock Full Vault — Upgrade to Insider from ₦900/mo →</a>
            </div>
          )}
        </div>

        {/* ── Origins Journal panel ── */}
        <div className={`ori-panel ${activeTab === "journal" ? "ori-panel--active" : ""}`}>
          <div className="ori-tours-header">
            <div style={{ fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#9a3412", marginBottom: 6 }}>Full Member Library</div>
            <h2 className="ori-tours-heading">Moveee Origins Articles & Community Memoirs</h2>
            <p className="ori-tours-sub">Curated weekend blueprints and personal essays from members across Nigeria.</p>
          </div>
          <div className="ori-journal-grid">
            <article className="ori-article-card">
              <span className="ori-article-kicker ori-article-kicker--guide">Curated City Guide · Issue #14</span>
              <h3 className="ori-article-title">7 Aesthetic Saturday Hangouts Under ₦10,000 You Didn&rsquo;t Know Existed</h3>
              <p className="ori-article-body">Full breakdown with exact Google Maps pins, gate fees, best arrival times for golden-hour photos, and budget food pairings in Lagos, Ibadan &amp; Abuja.</p>
            </article>
            <article className="ori-article-card">
              <span className="ori-article-kicker ori-article-kicker--memoir">Community Memoir · By Temi O.</span>
              <h3 className="ori-article-title">&ldquo;I Took a Solo Bus to Osogbo Sacred Grove After Burning Out at Work&rdquo;</h3>
              <p className="ori-article-body">&ldquo;I spent ₦14,200 total for the entire weekend, met two artists by the river, and came back on Sunday evening feeling like a human being again&hellip;&rdquo;</p>
            </article>
          </div>
        </div>
      </main>

      {/* ── Fund Wallet Modal ── */}
      <div className={`ori-modal-backdrop ${fundModal ? "open" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setFundModal(false); }}>
        <div className="ori-modal">
          <button className="ori-modal-close" onClick={() => setFundModal(false)} aria-label="Close"><XIcon /></button>
          <h3 className="ori-modal-title">Top Up Travel Wallet</h3>
          <p className="ori-modal-sub">Save towards your next adventure at your own pace.</p>
          <form className="ori-form" onSubmit={async (e) => {
            e.preventDefault();
            const amount = parseInt((e.currentTarget.elements.namedItem("amount") as HTMLInputElement).value, 10);
            if (!amount || amount < 1000) { showToast("Minimum top-up is ₦1,000."); return; }
            showToast("In a live deployment this triggers a Paystack popup. Wallet credited for demo.");
            setFundModal(false);
          }}>
            <div>
              <label htmlFor="fund-amount">Amount (₦)</label>
              <input id="fund-amount" name="amount" type="number" defaultValue={5000} min={1000} step={500} required />
            </div>
            <button type="submit" className="ori-submit-btn ori-submit-btn--forest">Add to Travel Wallet</button>
          </form>
        </div>
      </div>

      {/* ── Installment Top-up Modal ── */}
      <div className={`ori-modal-backdrop ${topupModal.booking ? "open" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setTopupModal({ booking: null }); }}>
        <div className="ori-modal">
          <button className="ori-modal-close" onClick={() => setTopupModal({ booking: null })} aria-label="Close"><XIcon /></button>
          <span className="ori-modal-eyebrow">Pay Small-Small Top-Up</span>
          <h3 className="ori-modal-title">{topupModal.booking?.tour_title ?? ""}</h3>
          <p className="ori-modal-sub">Remaining Balance: <strong>{topupModal.booking ? fmt(Math.max(0, topupModal.booking.total_price_kobo - topupModal.booking.paid_kobo)) : "₦0"}</strong></p>
          <form className="ori-form" onSubmit={async (e) => {
            e.preventDefault();
            const b = topupModal.booking;
            if (!b) return;
            const amountNaira = parseInt((e.currentTarget.elements.namedItem("topup_amount") as HTMLInputElement).value, 10);
            const sourceEl = e.currentTarget.elements.namedItem("topup_source") as HTMLSelectElement;
            const amount_kobo = amountNaira * 100;
            try {
              const r = await fetch(`${WP_URL}/wp-json/culture/v1/origins/bookings/${b.id}/topup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user_id: userId, amount_kobo, source: sourceEl.value }),
              });
              if (r.ok) {
                showToast("Installment recorded!");
                setTopupModal({ booking: null });
                await refreshWallet();
              } else {
                const err = await r.json();
                showToast(err?.message ?? "Payment failed. Try again.");
              }
            } catch { showToast("Network error. Try again."); }
          }}>
            <div>
              <label htmlFor="topup-amount">Amount to Pay Now (₦)</label>
              <input id="topup-amount" name="topup_amount" type="number" min={500} step={500} required />
              <div className="ori-quick-amounts">
                <button type="button" className="ori-quick-btn" onClick={() => { const el = document.getElementById("topup-amount") as HTMLInputElement; el.value = "5000"; }}>+₦5,000</button>
                <button type="button" className="ori-quick-btn" onClick={() => { const el = document.getElementById("topup-amount") as HTMLInputElement; el.value = "10000"; }}>+₦10,000</button>
                {topupModal.booking && (
                  <button type="button" className="ori-quick-btn ori-quick-btn--full" onClick={() => { const el = document.getElementById("topup-amount") as HTMLInputElement; const b = topupModal.booking!; el.value = String(Math.round(Math.max(0, b.total_price_kobo - b.paid_kobo) / 100)); }}>Clear Full Balance</button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="topup-source">Payment Source</label>
              <select id="topup-source" name="topup_source">
                <option value="card">Instant Card / Bank Transfer (Paystack)</option>
                <option value="wallet">Use Travel Wallet Credit</option>
              </select>
            </div>
            <button type="submit" className="ori-submit-btn">Confirm Installment Payment</button>
          </form>
        </div>
      </div>

      {/* ── Manage Seat Modal ── */}
      <div className={`ori-modal-backdrop ${manageModal.booking ? "open" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setManageModal({ booking: null }); }}>
        <div className="ori-modal">
          <button className="ori-modal-close" onClick={() => setManageModal({ booking: null })} aria-label="Close"><XIcon /></button>
          <h3 className="ori-modal-title">Manage Seat &amp; Escrow</h3>
          <p className="ori-modal-sub">{manageModal.booking?.tour_title}</p>
          <div className="ori-cancel-options">
            <div className="ori-cancel-option ori-cancel-option--transfer">
              <div>
                <span className="ori-cancel-option-title">Pass Your Seat to a Friend</span>
                <span className="ori-cancel-option-badge">Free Perk</span>
              </div>
              <p className="ori-cancel-option-desc">Transfer your reserved seat and paid escrow balance to another member up to 48 hrs before departure.</p>
              <div className="ori-cancel-transfer-row">
                <input type="email" placeholder="Friend's email or @handle" id="transfer-email" />
                <button className="ori-cancel-transfer-btn" onClick={() => showToast("Seat transfer request sent!")}>Transfer</button>
              </div>
            </div>
            <div className="ori-cancel-option ori-cancel-option--refund">
              <span className="ori-cancel-option-title">Cancel Booking (14+ Days Rule)</span>
              <p className="ori-cancel-option-desc">Convert 100% of your paid installments into Travel Wallet Credit valid for 12 months on any future tour.</p>
              <button className="ori-cancel-to-wallet-btn" onClick={async () => {
                const b = manageModal.booking;
                if (!b) return;
                try {
                  const r = await fetch(`${WP_URL}/wp-json/culture/v1/origins/bookings/${b.id}/cancel`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ user_id: userId }),
                  });
                  if (r.ok) {
                    const d = await r.json();
                    showToast(`Cancelled! ${fmt(d.credit_kobo)} added to your Travel Wallet.`);
                    setManageModal({ booking: null });
                    await refreshWallet();
                  } else {
                    showToast("Cancellation failed. Try again.");
                  }
                } catch { showToast("Network error. Try again."); }
              }}>
                Convert Paid Amount to Wallet Credit
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Policy Modal ── */}
      <div className={`ori-modal-backdrop ${policyModal ? "open" : ""}`} onClick={(e) => { if (e.target === e.currentTarget) setPolicyModal(false); }}>
        <div className="ori-modal">
          <button className="ori-modal-close" onClick={() => setPolicyModal(false)} aria-label="Close"><XIcon /></button>
          <h3 className="ori-modal-title" style={{ fontSize: "1.3rem" }}>Escrow &amp; Cancellation Rules</h3>
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10, fontSize: "0.8rem", color: "#57534e", lineHeight: 1.6 }}>
            <p><strong>14+ Days Before Trip:</strong> 100% Travel Wallet Credit or 90% cash refund.</p>
            <p><strong>7–13 Days Before Trip:</strong> 75% Travel Wallet Credit or 50% cash refund.</p>
            <p><strong>Under 7 Days / Missed Balance:</strong> Final balance due 7 days before departure. Late cancellations convert to 50% Travel Wallet Credit.</p>
            <p><strong>Free Seat Transfer:</strong> Transfer your spot to a friend up to 48 hrs before departure at zero fee.</p>
          </div>
          <button className="ori-submit-btn ori-submit-btn--forest" style={{ marginTop: 20 }} onClick={() => setPolicyModal(false)}>Close</button>
        </div>
      </div>

      {/* ── Toast ── */}
      <div className={`ori-toast ${toastVisible ? "visible" : ""}`} role="status" aria-live="polite">
        <CheckIcon />{toast}
      </div>
    </div>
  );
}
