"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { MessageCircle, Flag, Map, Gem, BarChart2, Palette, MessageSquare, CalendarDays, Tag, MapPin, PenLine, Film, BookOpen, Music, Trash2, type LucideIcon } from "lucide-react";
import type { FeedItem } from "@/lib/unified-feed";
import ReactionBar from "./ReactionBar";
import HashtagText from "./HashtagText";
import { decodeHtml } from "@/lib/decode-html";
import { useQuoteShare } from "@/context/QuoteShareContext";
import { sanitizeHtml } from "@/lib/sanitize";
import SourcePreviewCard from "./SourcePreviewCard";
import ProBadge from "@/components/ProBadge";
import ImageLightbox from "./ImageLightbox";
import AudioPreviewButton from "./AudioPreviewButton";

const CommunityDetailModal = dynamic(() => import("./CommunityDetailModal"), { ssr: false });
const ComposerModal = dynamic(() => import("./ComposerModal"), { ssr: false });

function PollDisplay({ postId, options, expiresAt }: { postId?: string; options: { text: string; votes: number }[]; expiresAt?: string }) {
  const [voted, setVoted] = useState<number | null>(null);
  const [pollOpts, setPollOpts] = useState(options);
  const [voting, setVoting] = useState(false);

  const expired = expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
  const showResults = voted !== null || expired;
  const totalVotes = pollOpts.reduce((s, o) => s + (o.votes ?? 0), 0);

  async function vote(i: number) {
    if (voting || voted !== null || expired || !postId) return;
    setVoting(true);
    try {
      const res = await fetch("/api/community/poll-vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post_id: Number(postId), option_index: i }),
      });
      if (res.ok) {
        const data = await res.json();
        setPollOpts(data.options);
        setVoted(i);
      }
    } catch {}
    setVoting(false);
  }

  const leadingIndex = showResults && totalVotes > 0
    ? pollOpts.reduce((best, o, i, arr) => (o.votes > arr[best].votes ? i : best), 0)
    : -1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "0.6rem" }}>
      {pollOpts.map((opt, i) => {
        const pct = showResults && totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
        const isLeading = i === leadingIndex;
        return (
          <button
            key={i}
            type="button"
            onClick={() => vote(i)}
            disabled={showResults || voting}
            style={{
              position: "relative",
              overflow: "hidden",
              background: "var(--paper)",
              border: isLeading ? "1.5px solid var(--ochre)" : "1px solid var(--rule)",
              borderRadius: "8px",
              padding: "9px 12px",
              textAlign: "left",
              cursor: showResults ? "default" : "pointer",
              fontSize: "0.82rem",
              color: "var(--ink)",
              fontFamily: "var(--font-sans), sans-serif",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            {showResults && (
              <span style={{
                position: "absolute",
                inset: 0,
                width: `${pct}%`,
                background: "rgba(197,73,31,0.15)",
                zIndex: 0,
              }} />
            )}
            <span style={{ position: "relative", zIndex: 1, fontWeight: isLeading ? 700 : 400 }}>
              {isLeading && "👑 "}{opt.text}
            </span>
            {showResults && (
              <span style={{
                position: "relative", zIndex: 1,
                fontSize: "0.74rem",
                color: "var(--gold, #b38238)",
                fontWeight: 700,
                flexShrink: 0,
                marginLeft: "8px",
              }}>
                {pct}%
              </span>
            )}
          </button>
        );
      })}
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.68rem", color: "var(--mute)", fontFamily: "var(--font-mono), monospace" }}>
        <span>
          {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
          {expiresAt && !expired && ` · ends ${new Date(expiresAt).toLocaleDateString("en-GB", { month: "short", day: "numeric" })}`}
          {expired && " · ended"}
        </span>
        {voted !== null && (
          <span style={{ color: "var(--gold, #b38238)", fontFamily: "var(--font-sans), sans-serif", fontWeight: 600 }}>
            · You voted: {pollOpts[voted]?.text} ✓
          </span>
        )}
      </div>
    </div>
  );
}

function RsvpDisplay({
  postId,
  capacity,
  initialCount,
  price,
  priceCurrency,
}: {
  postId?: string;
  capacity?: number;
  initialCount?: number;
  price?: number;
  priceCurrency?: string;
}) {
  const isPaid = !!price && price > 0;
  const [isAuthed, setIsAuthed] = useState<boolean | null>(null);
  const [status, setStatus] = useState<{ rsvped: boolean; count: number; paymentStatus?: string } | null>(
    initialCount !== undefined ? { rsvped: false, count: initialCount } : null
  );
  const [loading, setLoading] = useState(false);
  const [paidError, setPaidError] = useState("");
  // Guest RSVP email form (free events, unauthenticated)
  const [guestEmail, setGuestEmail] = useState("");
  const [guestSent, setGuestSent] = useState(false);
  const [guestError, setGuestError] = useState("");
  const [guestLoading, setGuestLoading] = useState(false);

  useEffect(() => {
    if (!postId) return;
    fetch(`/api/community/event-rsvp-status?post_id=${postId}`, { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) { setIsAuthed(false); return null; }
        setIsAuthed(true);
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (data) setStatus({ rsvped: !!data.rsvped, count: Number(data.count ?? initialCount ?? 0), paymentStatus: data.paymentStatus });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  const count = status?.count ?? initialCount ?? 0;
  const isFull = !!capacity && capacity > 0 && count >= capacity;
  const rsvped = !!status?.rsvped;

  function formatPrice(amount: number, currency: string) {
    const sym: Record<string, string> = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };
    return `${sym[currency] ?? currency}${amount.toLocaleString()}`;
  }

  async function toggle(e: React.MouseEvent) {
    e.stopPropagation();
    if (loading || !postId) return;
    if (!rsvped && isFull) return;
    setLoading(true);
    setPaidError("");
    try {
      if (isPaid && !rsvped) {
        const res = await fetch("/api/community/event-rsvp-paid-initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ post_id: Number(postId) }),
        });
        const data = await res.json();
        if (res.ok && data?.url) {
          window.location.href = data.url;
        } else {
          setPaidError(data?.error ?? "Payment could not be started. Please try again.");
        }
      } else {
        const res = await fetch(`/api/community/event-${rsvped ? "rsvp-cancel" : "rsvp"}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ post_id: Number(postId) }),
        });
        if (res.ok) {
          setStatus((prev) => ({
            rsvped: !rsvped,
            count: Math.max(0, (prev?.count ?? count) + (rsvped ? -1 : 1)),
          }));
        }
      }
    } catch {}
    setLoading(false);
  }

  async function submitGuestRsvp(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!guestEmail || !postId || guestLoading) return;
    setGuestLoading(true);
    setGuestError("");
    try {
      const res = await fetch("/api/community/event-rsvp-guest-magic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: guestEmail, post_id: Number(postId) }),
      });
      if (res.ok) {
        setGuestSent(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setGuestError(data?.error ?? "Could not send link. Please try again.");
      }
    } catch {
      setGuestError("Could not send link. Please try again.");
    }
    setGuestLoading(false);
  }

  const buttonLabel = isPaid
    ? rsvped
      ? "Going ✓"
      : isFull
      ? "Full"
      : `RSVP · ${formatPrice(price!, priceCurrency ?? "NGN")}`
    : rsvped
    ? "Going ✓"
    : isFull
    ? "Full"
    : "RSVP";

  // Paid event + unauthenticated: email → Flutterwave guest checkout
  async function submitGuestPaidRsvp(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!guestEmail || !postId || guestLoading) return;
    setGuestLoading(true);
    setGuestError("");
    try {
      const res = await fetch("/api/community/event-rsvp-paid-guest-initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: guestEmail, post_id: Number(postId) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.payment_url) {
        window.location.href = data.payment_url;
      } else {
        setGuestError(data?.error ?? "Payment could not be started. Please try again.");
      }
    } catch {
      setGuestError("Could not start payment. Please try again.");
    }
    setGuestLoading(false);
  }

  if (isPaid && isAuthed === false) {
    return (
      <div style={{ marginBottom: "0.6rem" }}>
        {guestSent ? (
          <p style={{ fontSize: "0.78rem", color: "var(--gold)", margin: 0, fontWeight: 600 }}>
            Redirecting to payment…
          </p>
        ) : (
          <form onSubmit={submitGuestPaidRsvp} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <input
              type="email"
              required
              placeholder="Your email"
              value={guestEmail}
              onChange={(ev) => setGuestEmail(ev.target.value)}
              onClick={(ev) => ev.stopPropagation()}
              style={{
                flex: "1 1 160px",
                minWidth: 0,
                padding: "7px 10px",
                fontSize: "0.78rem",
                border: "1px solid var(--rule)",
                borderRadius: "var(--radius-md, 4px)",
                background: "var(--paper)",
                color: "var(--ink)",
              }}
            />
            <button
              type="submit"
              disabled={guestLoading || isFull}
              style={{
                background: "var(--gold)",
                color: "#fff",
                border: "none",
                borderRadius: "999px",
                padding: "7px 14px",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: isFull ? "not-allowed" : "pointer",
                opacity: guestLoading ? 0.6 : 1,
              }}
            >
              {isFull ? "Full" : `Pay · ${formatPrice(price!, priceCurrency ?? "NGN")}`}
            </button>
          </form>
        )}
        {guestError && (
          <p style={{ margin: "4px 0 0", fontSize: "0.72rem", color: "var(--ochre)" }}>{guestError}</p>
        )}
        <span style={{ fontSize: "0.72rem", color: "var(--mute)", display: "block", marginTop: 4 }}>
          {count} going{capacity ? ` · ${capacity} Slots` : ""}
        </span>
      </div>
    );
  }

  // Free event + unauthenticated: show inline email form
  if (!isPaid && isAuthed === false) {
    return (
      <div style={{ marginBottom: "0.6rem" }}>
        {guestSent ? (
          <p style={{ fontSize: "0.78rem", color: "var(--gold)", margin: 0, fontWeight: 600 }}>
            Check your inbox — we sent you an RSVP link!
          </p>
        ) : (
          <form onSubmit={submitGuestRsvp} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <input
              type="email"
              required
              placeholder="Your email to RSVP"
              value={guestEmail}
              onChange={(ev) => setGuestEmail(ev.target.value)}
              onClick={(ev) => ev.stopPropagation()}
              style={{
                flex: "1 1 160px",
                minWidth: 0,
                padding: "7px 10px",
                fontSize: "0.78rem",
                border: "1px solid var(--rule)",
                borderRadius: "var(--radius-md, 4px)",
                background: "var(--paper)",
                color: "var(--ink)",
              }}
            />
            <button
              type="submit"
              disabled={guestLoading || isFull}
              style={{
                background: "var(--gold)",
                color: "#fff",
                border: "none",
                borderRadius: "999px",
                padding: "7px 14px",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: isFull ? "not-allowed" : "pointer",
                opacity: guestLoading ? 0.6 : 1,
              }}
            >
              {isFull ? "Full" : "Send link"}
            </button>
          </form>
        )}
        {guestError && (
          <p style={{ margin: "4px 0 0", fontSize: "0.72rem", color: "var(--ochre)" }}>{guestError}</p>
        )}
        <span style={{ fontSize: "0.72rem", color: "var(--mute)", display: "block", marginTop: 4 }}>
          {count} going{capacity ? ` · ${capacity} Slots` : ""}
        </span>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: "0.6rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <button
          type="button"
          onClick={toggle}
          disabled={loading || (!rsvped && isFull)}
          style={{
            background: rsvped ? "var(--paper)" : "var(--gold)",
            color: rsvped ? "var(--gold)" : "#fff",
            border: "1px solid var(--gold)",
            borderRadius: "999px",
            padding: "7px 14px",
            fontSize: "0.78rem",
            fontWeight: 700,
            cursor: !rsvped && isFull ? "not-allowed" : "pointer",
            opacity: loading ? 0.6 : 1,
          }}
        >
          {buttonLabel}
        </button>
        <span style={{ fontSize: "0.72rem", color: "var(--mute)" }}>
          {count} going{capacity ? ` · ${capacity} Slots` : ""}
        </span>
      </div>
      {paidError && (
        <p style={{ margin: "4px 0 0", fontSize: "0.72rem", color: "var(--ochre)" }}>{paidError}</p>
      )}
    </div>
  );
}
/**
 * Hub badge + inline Join button (docs/hubs-plan.md §10.4) — shown on any
 * feed card whose post carries a _hub_id (today that's always an official
 * Hub, since regular Hubs are still excluded from this feed). No bulk
 * join-status lookup exists yet, so this always starts on "Join" rather
 * than "Joined" even for an already-joined viewer — Culture_Hubs::join()
 * is idempotent, so clicking it again is a harmless no-op, just a
 * one-click-too-many for members who already joined. Revisit with a bulk
 * status endpoint if that turns out to matter in practice.
 */
function HubBadgeRow({ hubId, hubName, hubSlug, hubIsOfficial }: { hubId: number; hubName?: string; hubSlug?: string; hubIsOfficial?: boolean }) {
  const [joined, setJoined] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function join(e: React.MouseEvent) {
    e.stopPropagation();
    if (loading || joined) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/hub/${hubId}/join`, { method: "POST" });
      const data = await res.json().catch(() => null);
      // Trust the server's actual isMember, not just the HTTP status — a
      // write that silently failed server-side (e.g. a DB error) can still
      // come back as a 200 with isMember still false.
      if (res.ok && data?.isMember) {
        setJoined(true);
      } else {
        // Surfaced so a failed join isn't a silent no-op — previously the
        // button just reverted with no indication anything went wrong.
        setError(data?.message || "Couldn't join — try again");
      }
    } catch {
      setError("Couldn't join — try again");
    }
    setLoading(false);
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "0.5rem" }}>
      <Link
        href={hubSlug ? `/hub/${hubSlug}` : "/hub/discover"}
        onClick={(e) => e.stopPropagation()}
        style={{
          display: "inline-flex", alignItems: "center", gap: "4px",
          background: hubIsOfficial ? "var(--ochre)" : "var(--gold)",
          color: "#fff", fontSize: "0.62rem", fontWeight: 700,
          letterSpacing: "0.04em", padding: "3px 10px", borderRadius: "9999px",
          textDecoration: "none", whiteSpace: "nowrap",
        }}
      >
        <Tag size={9} strokeWidth={2.5} /> {hubName ?? "Hub"}
      </Link>
      <button
        type="button"
        onClick={join}
        disabled={loading || joined}
        title={error || undefined}
        style={{
          background: joined ? "transparent" : error ? "var(--error, #c62828)" : "var(--ink)",
          color: joined ? "var(--mute)" : "#fff",
          border: joined ? "1px solid var(--rule)" : "none",
          borderRadius: "9999px",
          padding: "3px 10px",
          fontSize: "0.62rem",
          fontWeight: 700,
          cursor: joined ? "default" : "pointer",
          opacity: loading ? 0.6 : 1,
        }}
      >
        {joined ? "Joined ✓" : error ? "Retry" : "Join"}
      </button>
    </div>
  );
}

import InternalLinkCard from "./InternalLinkCard";

const StoopEmbedCard = dynamic(() => import("./StoopEmbedCard"), { ssr: false });
const PulseDetailModal = dynamic(() => import("./PulseDetailModal"), { ssr: false });
const HappeningDetailModal = dynamic(() => import("./HappeningDetailModal"), { ssr: false });
const DirectoryDetailModal = dynamic(() => import("./DirectoryDetailModal"), { ssr: false });
const QuoteDetailModal = dynamic(() => import("./QuoteDetailModal"), { ssr: false });
const EventDetailModal = dynamic(() => import("./EventDetailModal"), { ssr: false });

/** Remove the last URL from text when a link preview will be shown for it. */
function stripTrailingUrl(text: string, sourceUrl?: string): string {
  if (!sourceUrl) return text;
  // Escape special regex chars in the URL then strip it (with surrounding whitespace)
  const escaped = sourceUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`\\s*${escaped}\\s*$`), "").trimEnd();
}

function GalleryCarousel({ images, onTap }: { images: string[]; onTap: (index: number) => void }) {
  const count = images.length;

  if (count === 0) return null;

  if (count === 1) {
    return (
      <div style={{ marginBottom: "0.6rem", borderRadius: "8px", overflow: "hidden", border: "1px solid var(--rule)" }}>
        <img
          src={images[0]}
          alt=""
          onClick={() => onTap(0)}
          style={{ width: "100%", maxHeight: "320px", objectFit: "cover", display: "block", cursor: "zoom-in" }}
          loading="lazy"
        />
      </div>
    );
  }

  // 2 images: fill the row side-by-side, no scrolling, no phantom space
  if (count === 2) {
    return (
      <div style={{ marginBottom: "0.6rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
        {images.map((img, i) => (
          <div
            key={i}
            style={{
              position: "relative",
              aspectRatio: "1",
              borderRadius: "8px",
              overflow: "hidden",
              border: "1px solid var(--rule)",
              cursor: "zoom-in",
            }}
            onClick={() => onTap(i)}
          >
            <img
              src={img}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              loading="lazy"
            />
            <div style={{
              position: "absolute",
              top: "6px",
              right: "6px",
              background: "rgba(0,0,0,0.55)",
              color: "#fff",
              fontSize: "10px",
              fontWeight: 600,
              lineHeight: 1,
              padding: "3px 6px",
              borderRadius: "9999px",
              pointerEvents: "none",
              letterSpacing: "0.02em",
            }}>
              {i + 1} / {count}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ marginBottom: "0.6rem" }}>
      {/* Scrollable strip — images slightly narrow so the next one peeks */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        } as React.CSSProperties}
      >
        {images.map((img, i) => (
          <div
            key={i}
            style={{
              position: "relative",
              flex: "0 0 calc(46% - 4px)",
              width: "calc(46% - 4px)",
              aspectRatio: "1",
              borderRadius: "8px",
              overflow: "hidden",
              border: "1px solid var(--rule)",
              scrollSnapAlign: "start",
              cursor: "zoom-in",
            }}
            onClick={() => onTap(i)}
          >
            <img
              src={img}
              alt=""
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              loading="lazy"
            />
            {/* Per-image static counter */}
            <div style={{
              position: "absolute",
              top: "6px",
              right: "6px",
              background: "rgba(0,0,0,0.55)",
              color: "#fff",
              fontSize: "10px",
              fontWeight: 600,
              lineHeight: 1,
              padding: "3px 6px",
              borderRadius: "9999px",
              pointerEvents: "none",
              letterSpacing: "0.02em",
            }}>
              {i + 1} / {count}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const TYPE_BADGE: Record<string, { label: string; bg: string; color: string }> = {
  pulse:     { label: "Pulse",      bg: "var(--cat-pulse-bg)",     color: "var(--cat-pulse-fg)" },
  editorial: { label: "Editorial",  bg: "var(--cat-editorial-bg)", color: "var(--cat-editorial-fg)" },
  happening: { label: "Happening",  bg: "var(--cat-happening-bg)", color: "var(--cat-happening-fg)" },
  directory: { label: "Directory",  bg: "var(--cat-directory-bg)", color: "var(--cat-directory-fg)" },
  quote:     { label: "Quote",      bg: "var(--cat-quote-bg)",     color: "var(--cat-quote-fg)" },
  community: { label: "Community",  bg: "var(--cat-community-bg)", color: "var(--cat-community-fg)" },
};

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function Badge({ label, bg, color }: { label: string; bg: string; color: string }) {
  return (
    <span style={{
      display: "inline-block",
      background: bg,
      color,
      fontSize: "0.58rem",
      fontWeight: 700,
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      padding: "0.18rem 0.45rem",
      borderRadius: "2px",
    }}>
      {label}
    </span>
  );
}

export default function FeedCard({
  item,
  onTagClick,
  onMentionClick,
  interestMatch,
  onDelete,
}: {
  item: FeedItem;
  onTagClick?: (tag: string) => void;
  onMentionClick?: (username: string) => void;
  interestMatch?: boolean;
  onDelete?: (id: string) => void;
}) {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const router = useRouter();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { data: session } = useSession();
  const handleMentionClick = onMentionClick ?? ((username: string) => router.push(`/${username}`));
  const typeMeta = TYPE_BADGE[item.type] ?? TYPE_BADGE.pulse;

  // ── Quote card ──
  function decodeHtml(str: string): string {
    if (!str) return str;
    return str
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&hellip;/g, "…")
      .replace(/&mdash;/g, "—")
      .replace(/&ndash;/g, "–")
      .replace(/&rsquo;/g, "’")
      .replace(/&lsquo;/g, "‘")
      .replace(/&rdquo;/g, "”")
      .replace(/&ldquo;/g, "“")
      .replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  }

  if (item.type === "quote") {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [modalOpen, setModalOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeModal = useCallback(() => setModalOpen(false), []);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { shareQuote } = useQuoteShare();

    return (
      <>
        <article
          onClick={() => setModalOpen(true)}
          style={{
            position: "relative",
            background: "var(--paper)",
            borderTop: "1px solid var(--rule)",
            borderRight: "1px solid var(--rule)",
            borderBottom: "1px solid var(--rule)",
            borderLeft: "4px solid var(--ochre)",
            borderRadius: "var(--radius-xl)",
            boxShadow: "0px 1px 3px rgba(20,17,13,0.06)",
            margin: "12px 16px",
            overflow: "hidden",
            minWidth: 0,
            padding: "18px 20px 14px 18px",
            cursor: "pointer",
          }}
        >
          {/* Top row: date + optional category chip */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
            <span style={{ fontSize: "0.72rem", color: "var(--mute)" }}>{formatDate(item.date)}</span>
            {item.quoteType && (
              <span style={{
                fontSize: "0.68rem",
                fontWeight: 600,
                color: "var(--ochre)",
                background: "rgba(122,36,28,0.08)",
                borderRadius: "var(--radius-full)",
                padding: "2px 9px",
                letterSpacing: "0.02em",
              }}>
                #{item.quoteType}
              </span>
            )}
          </div>

          {/* Opening quotation mark — text-xl (20px) matching the mockup */}
          <div style={{
            color: "var(--ochre)",
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontSize: "20px",
            lineHeight: 1,
            marginBottom: "6px",
            userSelect: "none",
          }}>
            "
          </div>

          {/* Quote text — text-base (1rem) / font-medium matching the mockup */}
          <p style={{
            color: "var(--ink)",
            fontFamily: "var(--font-fraunces), serif",
            fontSize: "1rem",
            fontWeight: 500,
            fontStyle: "italic",
            lineHeight: 1.55,
            margin: "0 0 10px",
          }}>
            "{decodeHtml(item.title)}"
          </p>

          {/* Attribution — text-xs (0.75rem) matching the mockup */}
          {(item.quoteAuthor || item.quoteSource) && (
            <p style={{ margin: "0 0 12px", fontSize: "0.75rem", lineHeight: 1.4 }}>
              {item.quoteAuthor && (
                <span style={{ color: "var(--ink)", fontWeight: 700 }}>
                  — {decodeHtml(item.quoteAuthor)}
                </span>
              )}
              {item.quoteSource && (
                <span style={{ color: "var(--mute)", fontWeight: 400 }}>
                  {item.quoteAuthor ? " " : ""}({decodeHtml(item.quoteSource)})
                </span>
              )}
            </p>
          )}

          {/* Info card — quote linked to a directory entry */}
          {item.linkedDirectorySlug && (() => {
            const entryTitle = item.quoteSource || item.filmTitle || item.bookTitle || item.musicTitle || item.locationName;
            if (!entryTitle) return null;
            const thumbUrl = item.filmCoverUrl || item.bookCoverUrl || item.musicCoverUrl || item.linkedDirectoryCoverUrl;
            const isFilm   = !!item.filmTitle;
            const isBook   = !!item.bookTitle;
            const isMusic  = !!item.musicTitle;
            const thumbH   = (isFilm || isBook) ? 50 : 40;
            const thumbW   = (isFilm || isBook) ? 36 : 40;
            const entrySubtitle = item.filmDirector || item.bookAuthor || item.musicArtist;
            const entryLabel = isFilm ? "Film" : isBook ? "Book" : isMusic ? "Music" : item.locationName ? "Place" : "Entry";
            const FallbackIcon = isFilm ? Film : isBook ? BookOpen : isMusic ? Music : MapPin;
            return (
              <Link
                href={`/directory/${item.linkedDirectorySlug}`}
                onClick={(e) => e.stopPropagation()}
                style={{
                  display: "inline-flex", alignItems: "center", gap: "10px",
                  padding: "6px 12px 6px 6px",
                  borderRadius: "var(--radius-xl)",
                  background: "var(--paper-deep)",
                  border: "1px solid var(--rule)",
                  textDecoration: "none", color: "inherit",
                  marginBottom: "12px", maxWidth: "100%", overflow: "hidden",
                }}
              >
                <div style={{
                  flexShrink: 0, width: thumbW, height: thumbH,
                  borderRadius: "var(--radius-md)",
                  overflow: "hidden",
                  background: "rgba(20,17,13,0.07)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {thumbUrl
                    ? <img src={thumbUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    : <FallbackIcon size={16} strokeWidth={1.5} style={{ color: "var(--mute)" }} />}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ochre)", marginBottom: "1px" }}>
                    {entryLabel}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {entryTitle}
                  </div>
                  {entrySubtitle && (
                    <div style={{ fontSize: "0.72rem", color: "var(--mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {entrySubtitle}
                    </div>
                  )}
                </div>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: "var(--mute)", flexShrink: 0 }}>
                  <path d="M7 17L17 7M17 7H7M17 7V17"/>
                </svg>
              </Link>
            );
          })()}

          <div onClick={(e) => e.stopPropagation()}>
            <ReactionBar
              itemId={item.wpId ?? item.id}
              itemType="quote"
              initialCounts={item.reactions ?? { love: 0, fire: 0, clap: 0 }}
              shareUrl={item.href}
              noBorder
              onShare={() => shareQuote(decodeHtml(item.title), item.quoteAuthor || null, item.quoteSource || null, item.href)}
            />
          </div>
        </article>
        {modalOpen && (
          <>
            <div onClick={closeModal} style={{ position: "fixed", inset: 0, zIndex: 7999, background: "rgba(20,17,13,0.55)" }} />
            <QuoteDetailModal item={item} onClose={closeModal} />
          </>
        )}
      </>
    );
  }

  // ── Community card (tweet-style) ──
  if (item.type === "community") {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeLightbox = useCallback(() => setLightbox(null), []);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [reportState, setReportState] = useState<"idle" | "confirm" | "sent" | "error">("idle");
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [modalOpen, setModalOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeModal = useCallback(() => setModalOpen(false), []);
    // Community posts open a centered modal overlay on click.
    const openPost = useCallback(() => setModalOpen(true), []);

    const isPro = item.communityTier === "patron";

    // Ownership / owner menu state
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [deleteConfirm, setDeleteConfirm] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [deleting, setDeleting] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [editComposerOpen, setEditComposerOpen] = useState(false);
    // Only detect orientation for event cards; other community cards don't use it.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [eventImgOrientation, setEventImgOrientation] = useState<"landscape"|"portrait"|"square"|"unknown">(
      item.templateType === "event" && item.image ? "unknown" : "square"
    );
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 540);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEffect(() => {
      const check = () => setIsMobile(window.innerWidth < 540);
      window.addEventListener("resize", check);
      return () => window.removeEventListener("resize", check);
    }, []);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEffect(() => {
      if (item.templateType !== "event" || !item.image) return;
      const img = new window.Image();
      img.onload = () => {
        const ratio = img.naturalWidth / img.naturalHeight;
        setEventImgOrientation(ratio > 1.2 ? "landscape" : ratio < 0.85 ? "portrait" : "square");
      };
      img.onerror = () => setEventImgOrientation("landscape");
      img.src = item.image;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [item.image, item.templateType]);

    const sessionUser = session?.user as any;
    const sessionUserId = sessionUser?.id ? Number(sessionUser.id) : sessionUser?.databaseId ? Number(sessionUser.databaseId) : null;
    const isOwn = !!(sessionUserId && item.communityAuthorId && sessionUserId === item.communityAuthorId);
    const canEdit = isOwn && (sessionUser?.tier === "patron" || sessionUser?.tier === "lit" || sessionUser?.isAdmin === true);

    async function handleDelete() {
      setDeleting(true);
      try {
        const res = await fetch("/api/community/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId: item.wpId }),
        });
        if (res.ok) {
          onDelete?.(item.id);
        } else {
          const d = await res.json().catch(() => ({}));
          alert(d.error ?? "Could not delete post.");
          setDeleting(false);
          setDeleteConfirm(false);
        }
      } catch {
        alert("Could not delete post.");
        setDeleting(false);
        setDeleteConfirm(false);
      }
    }

    async function submitReport(reason: string) {
      setReportState("sent");
      try {
        await fetch("/api/community/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId: item.wpId, reason }),
        });
      } catch {
        setReportState("error");
      }
    }

    // Derive an effective YouTube embed URL from videoUrl, sourceUrl, or inline text.
    const ytUrl: string | null = (() => {
      if (item.videoUrl) return item.videoUrl;
      const src = item.sourceUrl ?? "";
      if (src.includes("youtu.be") || src.includes("youtube.com/watch")) return src;
      const m = (item.title ?? "").match(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch[^\s]*|youtu\.be\/)[^\s]*/);
      return m ? m[0] : null;
    })();

    // Pause YouTube iframe when it scrolls out of view
    const ytIframeRef = useRef<HTMLIFrameElement>(null);
    useEffect(() => {
      const el = ytIframeRef.current;
      if (!el) return;
      const obs = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) {
          el.contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
        }
      }, { threshold: 0.1 });
      obs.observe(el);
      return () => obs.disconnect();
    }, [ytUrl]);

    return (
      <>
        <article
          id={`community-${item.id.replace("community-", "")}`}
          style={{
            position: "relative",
            background: "var(--paper)",
            border: "1px solid var(--rule)",
            borderRadius: "12px",
            boxShadow: "0px 1px 3px rgba(20,17,13,0.08), 0px 1px 2px rgba(20,17,13,0.04)",
            margin: "12px 16px",
            padding: "1rem 1.25rem",
            overflow: "hidden",
            minWidth: 0,
          }}
        >
          {interestMatch && (
            <span style={{
              position: "absolute",
              top: "-10px",
              right: "20px",
              background: "var(--ochre)",
              color: "#fff",
              fontFamily: "var(--font-sans), sans-serif",
              fontSize: "9px",
              fontWeight: 700,
              padding: "2px 8px",
              borderRadius: "9999px",
              zIndex: 10,
              boxShadow: "0px 1px 2px rgba(20,17,13,0.1)",
            }}>
              ✦ For You
            </span>
          )}
          {/* Author row — flex row for avatar + header only; all post content is full-width below */}
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start", marginBottom: "0.5rem" }}>
          {/* Avatar */}
          {item.communityAuthorUsername ? (
            <Link href={`/connect/${item.communityAuthorUsername}`} onClick={e => e.stopPropagation()} style={{ textDecoration: "none", flexShrink: 0 }}>
              <div style={{
                width: "34px", height: "34px", borderRadius: "50%",
                background: "var(--cat-community-bg)", border: "1px solid var(--cat-community-bg)",
                color: "var(--cat-community-fg)", fontSize: "0.62rem", fontWeight: 700,
                display: "flex", alignItems: "center", justifyContent: "center",
                overflow: "hidden",
                ...(isPro ? { boxShadow: "var(--glow-gold)" } : {}),
              }}>
                {item.communityAuthorAvatar ? (
                  <img src={item.communityAuthorAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                ) : (
                  (item.communityAuthor ?? "?").split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"
                )}
              </div>
            </Link>
          ) : (
            <div style={{
              width: "34px", height: "34px", borderRadius: "50%",
              background: "var(--cat-community-bg)", border: "1px solid var(--cat-community-bg)",
              color: "var(--cat-community-fg)", fontSize: "0.62rem", fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0, overflow: "hidden",
              ...(isPro ? { boxShadow: "var(--glow-gold)" } : {}),
            }}>
              {item.communityAuthorAvatar ? (
                <img src={item.communityAuthorAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                (item.communityAuthor ?? "?").split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?"
              )}
            </div>
          )}

          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Header: author info LEFT, type + hub badges RIGHT */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.5rem" }}>
              {/* Left: name + pro + timestamp */}
              <div style={{ display: "flex", flexDirection: "column", gap: "1px", minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                  {item.communityAuthorUsername ? (
                    <Link href={`/connect/${item.communityAuthorUsername}`} style={{ color: "var(--ink)", fontSize: "0.9rem", fontWeight: 700, textDecoration: "none" }} onClick={e => e.stopPropagation()}>
                      {item.communityAuthor || "Community Member"}
                    </Link>
                  ) : (
                    <span style={{ color: "var(--ink)", fontSize: "0.9rem", fontWeight: 700 }}>
                      {item.communityAuthor || "Community Member"}
                    </span>
                  )}
                  {isPro && <ProBadge size={13} />}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  {item.communityAuthorUsername && (
                    <span style={{ color: "var(--mute)", fontSize: "0.68rem" }}>@{item.communityAuthorUsername}</span>
                  )}
                  <span style={{ color: "var(--mute)", fontSize: "0.7rem", fontFamily: "var(--font-mono), monospace" }}>·</span>
                  <span style={{ color: "var(--mute)", fontSize: "0.7rem", fontFamily: "var(--font-mono), monospace" }}>{formatDate(item.date)}</span>
                </div>
              </div>
              {/* Right: type badge + hub/section badge */}
              <div style={{ display: "flex", gap: "0.3rem", alignItems: "center", flexShrink: 0 }}>
                {item.templateType && item.templateType !== "post" && (() => {
                  const typeMap: Record<string, { label: string; color: string; bg: string; Icon: LucideIcon }> = {
                    "itinerary":         { label: "Itinerary",  color: "#4f46e5", bg: "rgba(79,70,229,0.10)",  Icon: Map          },
                    "hidden-gem":        { label: "Place",      color: "#d97706", bg: "rgba(217,119,6,0.10)",  Icon: Gem          },
                    // review types: info card already conveys the type — no separate badge

                    "poll":              { label: "Poll",       color: "#059669", bg: "rgba(5,150,105,0.10)",  Icon: BarChart2    },
                    "project":           { label: "Project",    color: "#2563eb", bg: "rgba(37,99,235,0.10)",  Icon: Palette      },
                    "cultural-take":     { label: "Take",       color: "#7c3aed", bg: "rgba(124,58,237,0.10)", Icon: MessageSquare },
                    "happening":         { label: "Event",      color: "#e11d48", bg: "rgba(225,29,72,0.10)",  Icon: CalendarDays },
                    "event":             { label: "Event",      color: "#e11d48", bg: "rgba(225,29,72,0.10)",  Icon: CalendarDays },
                  };
                  const t = typeMap[item.templateType];
                  if (!t) return null;
                  return (
                    <span style={{
                      fontSize: "0.6rem", fontWeight: 600, padding: "2px 8px",
                      borderRadius: "999px", color: t.color, background: t.bg,
                      whiteSpace: "nowrap", fontFamily: "var(--font-sans), sans-serif",
                      display: "inline-flex", alignItems: "center", gap: "3px",
                    }}>
                      <t.Icon size={8} strokeWidth={2.5} />{t.label}
                    </span>
                  );
                })()}
                {(item.hubName || item.hubSlug || (item.communityTag && !item.hubId)) && (() => {
                  const tagLabel = item.hubName || item.communityTag;
                  const tagSlug  = item.hubSlug || item.communityTag?.toLowerCase();
                  return (
                    <Link
                      href={tagSlug ? `/hub/${tagSlug}` : "/hub/discover"}
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        fontSize: "0.6rem", fontWeight: 500,
                        padding: "2px 7px", borderRadius: "4px",
                        background: "rgba(168,162,158,0.15)", color: "var(--mute)",
                        whiteSpace: "nowrap", fontFamily: "var(--font-sans), sans-serif",
                        textDecoration: "none",
                      }}
                    >
                      #{tagLabel}
                    </Link>
                  );
                })()}
                {isOwn && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setOwnerMenuOpen(v => !v); }}
                    title="Post options"
                    style={{
                      background: "none", border: "none", cursor: "pointer",
                      color: "var(--mute)", padding: "2px 4px", borderRadius: "4px",
                      fontSize: "1rem", lineHeight: 1, display: "flex", alignItems: "center",
                    }}
                  >
                    ···
                  </button>
                )}
              </div>
            </div>
          </div>
          </div>

            {/* Text body — clicking opens the detail modal */}
            <div
              onClick={openPost}
              style={{ cursor: "pointer" }}
            >

              {/* Location badge */}
              {item.locationName && (
                <div style={{ fontSize: "0.72rem", color: "var(--mute)", marginBottom: "0.3rem", display: "flex", alignItems: "center", gap: "4px" }}>
                  <MapPin size={11} strokeWidth={2} /> {item.locationName}
                </div>
              )}

              {/* Post text — review types strip the title paragraph (shown in info card below) */}
              <div style={{
                color: "var(--ink)",
                fontSize: "0.97rem",
                lineHeight: 1.6,
                marginBottom: item.image ? "0.65rem" : "0.5rem",
              }}>
                {(() => {
                  const inlineYt = ytUrl && !item.videoUrl && !(item.sourceUrl?.includes("youtu")) ? ytUrl : undefined;
                  const stripBy = item.sourceUrl && !item.image ? item.sourceUrl : (inlineYt ?? undefined);
                  const fullText = stripTrailingUrl(item.title, stripBy);
                  if (item.templateType === "event") return null; // rendered inside the event card below
                  const isInfoCardType = ["music-review", "book-review", "film-review", "food-review"].includes(item.templateType ?? "");
                  if (isInfoCardType) {
                    // Strip any leading title the user typed (it duplicates the info card)
                    const reviewTitle = item.musicTitle || item.bookTitle || item.filmTitle || item.foodDishName;
                    let body = fullText;
                    if (reviewTitle && body.toLowerCase().startsWith(reviewTitle.toLowerCase())) {
                      body = body.slice(reviewTitle.length).replace(/^[\n\r\s]+/, "");
                    }
                    return body ? <HashtagText text={body} onMentionClick={handleMentionClick} clamp={6} /> : null;
                  }
                  const dblNl = fullText.indexOf("\n\n");
                  const singleNl = fullText.indexOf("\n");
                  const nlIdx = dblNl !== -1 ? dblNl : singleNl;
                  const sepLen = dblNl !== -1 ? 2 : 1;
                  if (nlIdx === -1) return <HashtagText text={fullText} onMentionClick={handleMentionClick} clamp={6} />;
                  const titlePart = fullText.slice(0, nlIdx).trim();
                  const bodyPart = fullText.slice(nlIdx + sepLen).trim();
                  return (
                    <>
                      <div style={{ fontWeight: 700, marginBottom: "0.25rem" }}>
                        <HashtagText text={titlePart} onMentionClick={handleMentionClick} />
                      </div>
                      {bodyPart && <HashtagText text={bodyPart} onMentionClick={handleMentionClick} clamp={4} />}
                    </>
                  );
                })()}
              </div>

              {/* Info card — discuss posts linked to a directory entry */}
              {item.templateType === "post" && item.linkedDirectorySlug && (() => {
                const entryTitle = item.filmTitle || item.bookTitle || item.musicTitle || item.artworkTitle || item.gameTitle || item.locationName;
                if (!entryTitle) return null;
                const isFilm  = !!item.filmTitle;
                const isBook  = !!item.bookTitle;
                const isMusic = !!item.musicTitle;
                const entryLabel = isFilm ? "Film" : isBook ? "Book" : isMusic ? "Music" : item.artworkTitle ? "Artwork" : item.gameTitle ? "Game" : "Place";
                const thumbUrl  = item.filmCoverUrl || item.bookCoverUrl || item.musicCoverUrl || item.linkedDirectoryCoverUrl;
                const thumbH    = (isFilm || isBook) ? 50 : 40;
                const thumbW    = (isFilm || isBook) ? 36 : 40;
                const entrySubtitle = item.filmDirector || item.bookAuthor || item.musicArtist;
                const FallbackIcon = isFilm ? Film : isBook ? BookOpen : isMusic ? Music : item.artworkTitle ? Palette : MapPin;
                return (
                  <Link
                    href={`/directory/${item.linkedDirectorySlug}`}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      display: "inline-flex", alignItems: "center", gap: "10px",
                      padding: "6px 12px 6px 6px",
                      borderRadius: "var(--radius-xl)",
                      background: "var(--paper-deep)",
                      border: "1px solid var(--rule)",
                      textDecoration: "none", color: "inherit",
                      marginBottom: "0.75rem", maxWidth: "100%", overflow: "hidden",
                    }}
                  >
                    <div style={{
                      flexShrink: 0, width: thumbW, height: thumbH,
                      borderRadius: "var(--radius-md)",
                      overflow: "hidden",
                      background: "rgba(20,17,13,0.07)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      {thumbUrl
                        ? <img src={thumbUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                        : <FallbackIcon size={16} strokeWidth={1.5} style={{ color: "var(--mute)" }} />}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ochre)", marginBottom: "1px" }}>
                        {entryLabel}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {entryTitle}
                      </div>
                      {entrySubtitle && (
                        <div style={{ fontSize: "0.72rem", color: "var(--mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {entrySubtitle}
                        </div>
                      )}
                    </div>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: "var(--mute)", flexShrink: 0 }}>
                      <path d="M7 17L17 7M17 7H7M17 7V17"/>
                    </svg>
                  </Link>
                );
              })()}

              {/* Info card — music review */}
              {item.templateType === "music-review" && (item.musicTitle || item.musicCoverUrl) && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", padding: "4px 12px 4px 4px", borderRadius: "var(--radius-xl)", background: "var(--paper-deep)", border: "1px solid var(--rule)", marginBottom: "0.75rem", maxWidth: "100%", overflow: "hidden" }}>
                  <div onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}>
                    <AudioPreviewButton src={item.musicPreviewUrl} coverUrl={item.musicCoverUrl} size={48} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {item.musicTitle && <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.musicTitle}</div>}
                    {item.musicArtist && <div style={{ fontSize: "0.75rem", color: "var(--mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.musicArtist}</div>}
                    {item.musicOverallRating != null && (
                      <div style={{ fontSize: "0.82rem", color: "var(--gold)", letterSpacing: "0.5px", marginTop: "2px" }}>
                        {"★".repeat(item.musicOverallRating)}{"☆".repeat(5 - item.musicOverallRating)}
                        <span style={{ fontSize: "0.68rem", color: "var(--mute)", marginLeft: "4px" }}>{item.musicOverallRating}/5</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Info card — book review */}
              {item.templateType === "book-review" && (item.bookTitle || item.bookCoverUrl) && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", padding: "6px 12px 6px 6px", borderRadius: "var(--radius-xl)", background: "var(--paper-deep)", border: "1px solid var(--rule)", marginBottom: "0.75rem", maxWidth: "100%", overflow: "hidden" }}>
                  <div style={{ flexShrink: 0, width: 36, height: 50, borderRadius: "var(--radius-md)", overflow: "hidden", background: "rgba(20,17,13,0.07)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {item.bookCoverUrl
                      ? <img src={item.bookCoverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                      : <BookOpen size={18} strokeWidth={1.5} style={{ color: "var(--mute)" }} />}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {item.bookTitle && <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.bookTitle}</div>}
                    {item.bookAuthor && <div style={{ fontSize: "0.75rem", color: "var(--mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.bookAuthor}</div>}
                    {item.bookOverallRating != null && (
                      <div style={{ fontSize: "0.82rem", color: "var(--gold)", letterSpacing: "0.5px", marginTop: "2px" }}>
                        {"★".repeat(item.bookOverallRating)}{"☆".repeat(5 - item.bookOverallRating)}
                        <span style={{ fontSize: "0.68rem", color: "var(--mute)", marginLeft: "4px" }}>{item.bookOverallRating}/5</span>
                      </div>
                    )}
                    {item.bookStatus && <div style={{ fontSize: "0.68rem", color: "var(--mute)", marginTop: "1px" }}>{item.bookStatus}</div>}
                  </div>
                </div>
              )}

              {/* Info card — film review */}
              {item.templateType === "film-review" && (item.filmTitle || item.filmCoverUrl) && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", padding: "6px 12px 6px 6px", borderRadius: "var(--radius-xl)", background: "var(--paper-deep)", border: "1px solid var(--rule)", marginBottom: "0.75rem", maxWidth: "100%", overflow: "hidden" }}>
                  <div style={{ flexShrink: 0, width: 36, height: 50, borderRadius: "var(--radius-md)", overflow: "hidden", background: "rgba(20,17,13,0.07)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {item.filmCoverUrl
                      ? <img src={item.filmCoverUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                      : <Film size={18} strokeWidth={1.5} style={{ color: "var(--mute)" }} />}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {item.filmTitle && <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.filmTitle}</div>}
                    {item.filmDirector && <div style={{ fontSize: "0.75rem", color: "var(--mute)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.filmDirector}</div>}
                    {item.filmOverallRating != null && (
                      <div style={{ fontSize: "0.82rem", color: "var(--gold)", letterSpacing: "0.5px", marginTop: "2px" }}>
                        {"★".repeat(item.filmOverallRating)}{"☆".repeat(5 - item.filmOverallRating)}
                        <span style={{ fontSize: "0.68rem", color: "var(--mute)", marginLeft: "4px" }}>{item.filmOverallRating}/5</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Info card — food review (only when a photo is attached) */}
              {item.templateType === "food-review" && item.image && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "10px", padding: "6px 12px 6px 6px", borderRadius: "var(--radius-xl)", background: "var(--paper-deep)", border: "1px solid var(--rule)", marginBottom: "0.75rem", maxWidth: "100%", overflow: "hidden" }}>
                  <div style={{ flexShrink: 0, width: 44, height: 44, borderRadius: "var(--radius-md)", overflow: "hidden" }}>
                    <img src={item.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    {item.foodDishName && <div style={{ fontWeight: 700, fontSize: "0.9rem", color: "var(--ink)", lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: "2px" }}>{item.foodDishName}</div>}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      {item.foodRatingTaste != null && (
                        <span style={{ fontSize: "0.75rem", color: "var(--mute)" }}>Taste <span style={{ color: "var(--gold)" }}>{"★".repeat(item.foodRatingTaste)}{"☆".repeat(5 - item.foodRatingTaste)}</span></span>
                      )}
                      {item.foodRatingValue != null && (
                        <span style={{ fontSize: "0.75rem", color: "var(--mute)" }}>Value <span style={{ color: "var(--gold)" }}>{"★".repeat(item.foodRatingValue)}{"☆".repeat(5 - item.foodRatingValue)}</span></span>
                      )}
                      {item.foodRatingVibe != null && (
                        <span style={{ fontSize: "0.75rem", color: "var(--mute)" }}>Vibe <span style={{ color: "var(--gold)" }}>{"★".repeat(item.foodRatingVibe)}{"☆".repeat(5 - item.foodRatingVibe)}</span></span>
                      )}
                    </div>
                  </div>
                </div>
              )}

            {/* Poll inline */}
            {item.templateType === "poll" && item.pollOptions && (
              <PollDisplay postId={item.wpId} options={item.pollOptions} expiresAt={item.pollExpiresAt} />
            )}

            {/* Event card — orientation-aware layout */}
            {item.templateType === "event" && (() => {
              const isPortrait = eventImgOrientation === "portrait" || eventImgOrientation === "square";
              const evTitle = item.eventPostTitle ?? (() => {
                const nlIdx = item.title.indexOf("\n");
                return nlIdx === -1 ? item.title.trim() : item.title.slice(0, nlIdx).trim();
              })();
              const rawBody = item.eventPostTitle ? item.title.trim() : (() => {
                const nlIdx = item.title.indexOf("\n");
                return nlIdx === -1 ? "" : item.title.slice(nlIdx + 1).trim();
              })();
              const evBody = rawBody === evTitle ? "" : rawBody;
              const evLabel = (
                <div style={{ fontSize: "0.62rem", fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--ochre)", marginBottom: "5px" }}>
                  Community Event
                </div>
              );
              const evDate = item.eventDate && (
                <div style={{ fontSize: "0.92rem", color: "var(--mute)", display: "flex", alignItems: "center", gap: "4px", marginBottom: "3px" }}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: "var(--ochre)", flexShrink: 0 } as React.CSSProperties}>
                    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                  </svg>
                  {(() => {
                    const d = new Date(item.eventDate);
                    const dateText = d.toLocaleDateString("en-GB", { weekday: "short", month: "short", day: "numeric" });
                    const h = d.getHours(), m = d.getMinutes();
                    return (h !== 0 || m !== 0) ? `${dateText}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : dateText;
                  })()}
                </div>
              );
              const evLocation = (item.location || item.city) && (
                <div style={{ fontSize: "0.92rem", color: "var(--mute)", display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px" }}>
                  <svg width="9" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: "var(--ochre)", flexShrink: 0 } as React.CSSProperties}>
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                    <circle cx="12" cy="9" r="2.5"/>
                  </svg>
                  {[item.location, item.city].filter(Boolean).join(", ")}
                </div>
              );
              const evAdmission = item.admission && (
                <div style={{ fontSize: "0.92rem", color: "var(--mute)", display: "flex", alignItems: "center", gap: "4px", marginBottom: "4px" }}>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: "var(--ochre)", flexShrink: 0 } as React.CSSProperties}>
                    <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v2z"/>
                  </svg>
                  {item.admission}
                </div>
              );
              const evRsvp = (item.rsvpEnabled || item.ticketUrl) ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "4px" }}>
                  {item.rsvpEnabled ? (
                    <>
                      <span style={{ fontSize: "0.68rem", color: "var(--mute)" }}>
                        {item.rsvpCapacity ? `${item.rsvpCapacity} Slots` : ""}
                      </span>
                      <span style={{ display: "inline-flex", padding: "5px 14px", borderRadius: "var(--radius-full)", background: "var(--ink)", color: "#fff", fontSize: "0.72rem", fontWeight: 700, pointerEvents: "none", letterSpacing: "0.03em", flexShrink: 0 }}>
                        RSVP
                      </span>
                    </>
                  ) : (
                    <div style={{ display: "flex", justifyContent: "flex-end", width: "100%" }}>
                      <a href={item.ticketUrl!} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ display: "inline-flex", alignItems: "center", padding: "5px 14px", borderRadius: "var(--radius-full)", backgroundColor: "var(--ochre)", color: "#fff", fontSize: "0.72rem", fontWeight: 700, textDecoration: "none" }}>
                        Get tickets →
                      </a>
                    </div>
                  )}
                </div>
              ) : null;

              if (isPortrait && item.image && !isMobile) {
                // Portrait / square: image left 38%, content right
                return (
                  <div style={{ borderRadius: "var(--radius-xl)", overflow: "hidden", border: "1px solid var(--rule)", marginBottom: "0.6rem", display: "flex", flexDirection: "row" }}>
                    <div style={{ width: "38%", flexShrink: 0, overflow: "hidden" }}>
                      <img src={item.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} loading="lazy" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0, padding: "10px 12px", backgroundColor: "var(--paper-deep)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                      <div>
                        {evLabel}
                        {evTitle && <div style={{ fontWeight: 700, fontSize: "clamp(1.3rem, 4vw, 2.0rem)", color: "var(--ink)", lineHeight: 1.2, marginBottom: "6px" }}>{evTitle}</div>}
                        {evDate}
                        {evLocation}
                        {evAdmission}
                        {item.organiserName && (
                          <div style={{ fontSize: "0.68rem", color: "var(--mute)", marginBottom: "4px" }}>
                            By {item.organiserSlug
                              ? <a href={`/directory/${item.organiserSlug}`} onClick={(e) => e.stopPropagation()} style={{ color: "var(--ochre)" }}>{item.organiserName}</a>
                              : item.organiserName}
                          </div>
                        )}
                      </div>
                      {evRsvp}
                    </div>
                  </div>
                );
              }

              // Landscape (or unknown while loading): full-width cover image on top
              return (
                <div style={{ borderRadius: "var(--radius-xl)", overflow: "hidden", border: "1px solid var(--rule)", marginBottom: "0.6rem" }}>
                  {item.image && (
                    <div style={{ width: "100%", overflow: "hidden" }}>
                      <img src={item.image} alt="" style={{ width: "100%", display: "block", maxHeight: "220px", objectFit: "cover" }} loading="lazy" />
                    </div>
                  )}
                  <div style={{ padding: "12px 14px", backgroundColor: "var(--paper-deep)" }}>
                    {evLabel}
                    {evTitle && <div style={{ fontWeight: 700, fontSize: "clamp(1.3rem, 4vw, 2.0rem)", color: "var(--ink)", lineHeight: 1.2, marginBottom: "5px" }}>{evTitle}</div>}
                    {evBody && (
                      <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)", lineHeight: 1.5, marginBottom: "7px", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } as React.CSSProperties}>
                        {evBody}
                      </div>
                    )}
                    {evDate}
                    {evLocation}
                    {evAdmission}
                    {item.organiserName && (
                      <div style={{ fontSize: "0.72rem", color: "var(--mute)", marginBottom: "8px" }}>
                        By {item.organiserSlug
                          ? <a href={`/directory/${item.organiserSlug}`} onClick={(e) => e.stopPropagation()} style={{ color: "var(--ochre)" }}>{item.organiserName}</a>
                          : item.organiserName}
                      </div>
                    )}
                    {evRsvp}
                  </div>
                </div>
              );
            })()}

            {/* Gallery carousel — all image-capable templates except events (image already shown inside the event card) */}
            {item.galleryImages && item.galleryImages.length >= 1 && item.templateType !== "event" && (
              <GalleryCarousel images={item.galleryImages} onTap={(index) => setLightbox({ images: item.galleryImages!, index })} />
            )}

            {/* Video embed — uses ytUrl which covers videoUrl, sourceUrl-is-YouTube, and inline YouTube */}
            {ytUrl && (
              <div style={{ marginBottom: "0.6rem" }}>
                {ytUrl.includes("youtube.com") || ytUrl.includes("youtu.be") ? (
                  <iframe
                    ref={ytIframeRef}
                    src={`https://www.youtube.com/embed/${ytUrl.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]+)/)?.[1] ?? ""}?enablejsapi=1`}
                    style={{ width: "100%", aspectRatio: "16/9", border: "none", borderRadius: "6px" }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media"
                    allowFullScreen
                  />
                ) : (
                  <a href={ytUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gold)", fontSize: "0.78rem" }}>
                    Watch video →
                  </a>
                )}
              </div>
            )}

            {/* Itinerary stops — grid with images when available */}
            {item.templateType === "itinerary" && item.itineraryStops && item.itineraryStops.length > 0 && (() => {
              const hasImages = item.itineraryStops.some((s: any) => s.image_url);
              if (hasImages) {
                return (
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                    gap: "8px",
                    marginBottom: "0.6rem",
                  }}>
                    {item.itineraryStops.slice(0, 6).map((stop: any, i: number) => (
                      <div key={i} style={{ position: "relative", borderRadius: "var(--radius-lg)", overflow: "hidden", background: "var(--paper-deep)", border: "1px solid var(--rule)" }}>
                        {stop.image_url ? (
                          <img src={stop.image_url} alt={stop.name} style={{ width: "100%", height: "96px", objectFit: "cover", display: "block" }} loading="lazy" />
                        ) : (
                          <div style={{ width: "100%", height: "96px", background: "var(--paper-deep)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <MapPin size={28} strokeWidth={1.5} style={{ color: "var(--mute)" }} />
                          </div>
                        )}
                        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "linear-gradient(to top, rgba(20,17,13,0.75) 0%, transparent 100%)", padding: "6px 6px 5px" }}>
                          <span style={{ color: "#fff", fontSize: "0.6rem", fontWeight: 600, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {i + 1}. {stop.name}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              }
              return (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "0.6rem" }}>
                  {item.itineraryStops.map((stop: any, i: number) => (
                    <div key={i} style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                      <div style={{
                        width: "22px", height: "22px", borderRadius: "50%",
                        background: "var(--gold)", color: "#fff",
                        fontSize: "0.65rem", fontWeight: 700,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        flexShrink: 0, marginTop: "1px",
                      }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: "0.82rem", color: "var(--ink)" }}>{stop.name}</div>
                        {stop.note && <div style={{ fontSize: "0.75rem", color: "var(--mute)", lineHeight: 1.4 }}>{stop.note}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Single image — only when no gallery; events use the image inside their card */}
            {item.image && !item.galleryImages?.length && item.templateType !== "event" && (
              <div
                onClick={() => setLightbox({ images: [item.image!], index: 0 })}
                style={{ width: "100%", maxHeight: "280px", overflow: "hidden", borderRadius: "6px", marginBottom: "0.6rem", border: "1px solid var(--rule)", cursor: "zoom-in" }}
              >
                <img src={item.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "opacity 0.15s" }} loading="lazy" />
              </div>
            )}
            {lightbox && (
              <ImageLightbox
                images={lightbox.images}
                initialIndex={lightbox.index}
                alt={item.title}
                onClose={closeLightbox}
              />
            )}

            {/* Stoop embed card */}
            {item.stoopClusterId && (
              <div style={{ marginBottom: "0.5rem" }}>
                <StoopEmbedCard clusterId={item.stoopClusterId} />
              </div>
            )}

            {/* Link preview card — skip if source URL is a YouTube link (video embeds instead) */}
            {!item.image && item.sourceUrl && !ytUrl && (
              <div style={{ marginBottom: "0.5rem" }}>
                <SourcePreviewCard
                  goUrl={`/go/link?url=${encodeURIComponent(item.sourceUrl)}`}
                  sourceName={item.source ?? ""}
                  sourceUrl={item.sourceUrl}
                  ogTitle={item.ogTitle}
                  ogDescription={item.ogDescription}
                  ogImage={item.ogImage}
                />
              </div>
            )}

            </div>

            {/* Reactions + comment + flag — all inside the action pill */}
            {item.wpId && (
              <div style={{
                minWidth: 0, paddingTop: "0.5rem",
                borderTop: "1px solid var(--rule)", marginTop: "0.25rem",
                opacity: reportState === "idle" ? 1 : 0.6, transition: "opacity 0.15s",
              }}>
                <ReactionBar
                  noBorder
                  itemId={item.wpId}
                  itemType="community"
                  initialCounts={item.reactions ?? { love: 0, fire: 0, clap: 0 }}
                  shareUrl={`${typeof window !== "undefined" ? window.location.origin : ""}/community/${item.slug}`}
                  onComment={openPost}
                  commentCount={item.commentCount ?? 0}
                  flagSlot={
                    reportState === "idle" ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); setReportState("confirm"); }}
                        title="Report this post"
                        style={{ display: "flex", alignItems: "center", background: "none", border: "none", padding: "4px 2px", cursor: "pointer", color: "var(--mute)", lineHeight: 1 }}
                      >
                        <Flag size={13} strokeWidth={1.8} />
                      </button>
                    ) : reportState === "confirm" ? null
                    : reportState === "sent" ? (
                      <span style={{ fontSize: "0.62rem", fontWeight: 700, color: "var(--mute)", whiteSpace: "nowrap" }}>Reported ✓</span>
                    ) : (
                      <span style={{ fontSize: "0.62rem", color: "var(--error)", whiteSpace: "nowrap" }}>Couldn't send.</span>
                    )
                  }
                />
              </div>
            )}
        </article>
        {modalOpen && (
          <>
            <div onClick={closeModal} style={{ position: "fixed", inset: 0, zIndex: 7999, background: "rgba(20,17,13,0.55)" }} />
            {item.templateType === "event"
              ? <EventDetailModal item={item} onClose={closeModal} />
              : <CommunityDetailModal item={item} onClose={closeModal} />
            }
          </>
        )}
        {reportState === "confirm" && (
          <>
            <div onClick={() => setReportState("idle")} style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(20,17,13,0.45)" }} />
            <div style={{
              position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
              width: "min(480px, 100%)", zIndex: 9001,
              background: "var(--paper, #f3ece0)",
              borderRadius: "20px 20px 0 0",
              padding: "0.75rem 1.25rem 1.5rem",
              boxShadow: "0 -8px 32px rgba(20,17,13,0.18)",
            }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(20,17,13,0.2)", margin: "0 auto 1.1rem" }} />
              <p style={{ margin: "0 0 1rem", fontSize: "0.8rem", fontWeight: 700, color: "var(--ink)", textAlign: "center", letterSpacing: "0.02em" }}>Report this post</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {(["spam", "harassment", "inappropriate"] as const).map((r) => (
                  <button
                    key={r}
                    onClick={(e) => { e.stopPropagation(); submitReport(r); }}
                    style={{
                      width: "100%", padding: "0.75rem 1rem",
                      background: "var(--paper-deep, #f8f6f2)", border: "1px solid var(--rule, #e8e2d8)",
                      borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                      textAlign: "left", fontSize: "0.88rem", color: "var(--ink)",
                      fontFamily: "inherit", fontWeight: 500, textTransform: "capitalize",
                    }}
                  >
                    {r}
                  </button>
                ))}
                <button
                  onClick={(e) => { e.stopPropagation(); setReportState("idle"); }}
                  style={{
                    width: "100%", marginTop: "0.25rem", padding: "0.75rem 1rem",
                    background: "transparent", border: "none",
                    borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                    fontSize: "0.85rem", color: "var(--mute)", fontFamily: "inherit", fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}

        {/* Owner menu dropdown */}
        {ownerMenuOpen && (
          <>
            <div onClick={(e) => { e.stopPropagation(); setOwnerMenuOpen(false); }} style={{ position: "fixed", inset: 0, zIndex: 9000 }} />
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
                width: "min(480px, 100%)", zIndex: 9001,
                background: "var(--paper, #f3ece0)",
                borderRadius: "20px 20px 0 0",
                padding: "0.75rem 1.25rem 1.5rem",
                boxShadow: "0 -8px 32px rgba(20,17,13,0.18)",
              }}
            >
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(20,17,13,0.2)", margin: "0 auto 1.1rem" }} />
              <p style={{ margin: "0 0 1rem", fontSize: "0.8rem", fontWeight: 700, color: "var(--ink)", textAlign: "center", letterSpacing: "0.02em" }}>Post options</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {canEdit && (
                  <button
                    onClick={() => { setOwnerMenuOpen(false); setEditComposerOpen(true); }}
                    style={{
                      width: "100%", padding: "0.75rem 1rem",
                      background: "var(--paper-deep, #f8f6f2)", border: "1px solid var(--rule, #e8e2d8)",
                      borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                      textAlign: "left", fontSize: "0.88rem", color: "var(--ink)",
                      fontFamily: "inherit", fontWeight: 500,
                    }}
                  >
                    <PenLine size={13} strokeWidth={2} style={{ verticalAlign: "middle", marginRight: 5 }} />Edit post
                  </button>
                )}
                <button
                  onClick={() => { setOwnerMenuOpen(false); setDeleteConfirm(true); }}
                  style={{
                    width: "100%", padding: "0.75rem 1rem",
                    background: "var(--paper-deep, #f8f6f2)", border: "1px solid var(--rule, #e8e2d8)",
                    borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                    textAlign: "left", fontSize: "0.88rem", color: "#c0392b",
                    fontFamily: "inherit", fontWeight: 500,
                  }}
                >
                  <Trash2 size={13} strokeWidth={2} style={{ verticalAlign: "middle", marginRight: 5 }} />Delete post
                </button>
                <button
                  onClick={() => setOwnerMenuOpen(false)}
                  style={{
                    width: "100%", marginTop: "0.25rem", padding: "0.75rem 1rem",
                    background: "transparent", border: "none",
                    borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                    fontSize: "0.85rem", color: "var(--mute)", fontFamily: "inherit", fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}

        {/* Delete confirm sheet */}
        {deleteConfirm && (
          <>
            <div onClick={(e) => { e.stopPropagation(); if (!deleting) setDeleteConfirm(false); }} style={{ position: "fixed", inset: 0, zIndex: 9000, background: "rgba(20,17,13,0.45)" }} />
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "fixed", bottom: 0, left: "50%", transform: "translateX(-50%)",
                width: "min(480px, 100%)", zIndex: 9001,
                background: "var(--paper, #f3ece0)",
                borderRadius: "20px 20px 0 0",
                padding: "0.75rem 1.25rem 1.5rem",
                boxShadow: "0 -8px 32px rgba(20,17,13,0.18)",
              }}
            >
              <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(20,17,13,0.2)", margin: "0 auto 1.1rem" }} />
              <p style={{ margin: "0 0 0.5rem", fontSize: "0.95rem", fontWeight: 700, color: "var(--ink)", textAlign: "center" }}>Delete this post?</p>
              <p style={{ margin: "0 0 1.25rem", fontSize: "0.8rem", color: "var(--mute)", textAlign: "center", lineHeight: 1.5 }}>This can't be undone.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  style={{
                    width: "100%", padding: "0.85rem 1rem",
                    background: "#c0392b", border: "none",
                    borderRadius: "var(--radius-lg, 6px)", cursor: deleting ? "not-allowed" : "pointer",
                    fontSize: "0.9rem", color: "#fff", fontFamily: "inherit", fontWeight: 700,
                    opacity: deleting ? 0.7 : 1,
                  }}
                >
                  {deleting ? "Deleting…" : "Yes, delete"}
                </button>
                <button
                  onClick={() => setDeleteConfirm(false)}
                  disabled={deleting}
                  style={{
                    width: "100%", padding: "0.75rem 1rem",
                    background: "transparent", border: "none",
                    borderRadius: "var(--radius-lg, 6px)", cursor: "pointer",
                    fontSize: "0.85rem", color: "var(--mute)", fontFamily: "inherit", fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}

        {/* Edit modal (Pro only) — full ComposerModal pre-filled with current post data */}
        <ComposerModal
          open={editComposerOpen}
          editItem={item}
          onClose={() => setEditComposerOpen(false)}
          onSuccess={() => { setEditComposerOpen(false); router.refresh(); }}
        />
      </>
    );
  }

  // ── Pulse card — inline content with source preview ──
  if (item.type === "pulse") {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [modalOpen, setModalOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeModal = useCallback(() => setModalOpen(false), []);

    // Use the raw HTML body for rendering (preserves <p> paragraphs).
    // Fall back to excerpt (already plain text) if no body.
    const hasHtmlBody = !!item.body;
    const CLAMP_LINES = 6; // CSS line-clamp applied when not expanded
    const [expanded, setExpanded] = useState(false);
    // For "is long" heuristic on plain-text fallback path
    const plainText = hasHtmlBody ? item.body!.replace(/<[^>]+>/g, "") : (item.excerpt ?? "");
    const isLong = plainText.length > 320;

    const goUrl = item.wpId ? `/go/${item.wpId}` : item.sourceUrl ?? "#";

    return (
      <>
        <article
          style={{
            position: "relative",
            background: "var(--paper)",
            border: "1px solid var(--rule)",
            borderRadius: "12px",
            boxShadow: "0px 1px 3px rgba(20,17,13,0.08), 0px 1px 2px rgba(20,17,13,0.04)",
            margin: "12px 16px",
            padding: "1rem 1.25rem",
            overflow: "hidden",
            minWidth: 0,
          }}
        >
          {/* Eyebrow row — plain mono text, no colored pill */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
            <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ochre)" }}>
              Pulse Wire
            </span>
            {item.region && (
              <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", color: "var(--mute)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                · {item.region}
              </span>
            )}
            {item.arm && (
              <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", color: "var(--mute)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                · {item.arm}
              </span>
            )}
            <span style={{ marginLeft: "auto", color: "var(--mute)", fontSize: "0.68rem" }}>{formatDate(item.date)}</span>
          </div>

          {/* Clickable body opens modal */}
          <div
            onClick={() => setModalOpen(true)}
            style={{ cursor: "pointer" }}
          >
            <h3 style={{
              color: "var(--ink)",
              fontFamily: "var(--font-fraunces), serif",
              fontSize: "0.97rem",
              fontWeight: 700,
              lineHeight: 1.35,
              marginBottom: "0.5rem",
            }}>
              {decodeHtml(item.title)}
            </h3>

            {item.image && (
              <div style={{ width: "100%", maxHeight: "220px", overflow: "hidden", borderRadius: "6px", marginBottom: "0.6rem", border: "1px solid var(--rule)" }}>
                <img src={item.image} alt={item.title} style={{ width: "100%", height: "220px", objectFit: "cover", display: "block" }} loading="lazy" />
              </div>
            )}

            {hasHtmlBody ? (
              <div
                className="pulse-body"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.body!) }}
                style={{
                  color: "var(--ink-soft)",
                  fontSize: "0.88rem",
                  lineHeight: 1.6,
                  overflow: "hidden",
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: expanded ? "unset" : CLAMP_LINES,
                }}
              />
            ) : plainText ? (
              <p style={{ color: "var(--ink-soft)", fontSize: "14px", lineHeight: 1.6, margin: 0, whiteSpace: "pre-line" }}>
                {decodeHtml(plainText)}
              </p>
            ) : null}
          </div>

          {isLong && !expanded && (
            <button
              onClick={() => setModalOpen(true)}
              style={{ background: "none", border: "none", color: "var(--gold)", fontSize: "0.78rem", fontWeight: 600, cursor: "pointer", padding: "0.25rem 0", marginTop: "0.25rem" }}
            >
              Read more
            </button>
          )}

          {/* Source preview card */}
          {item.sourceUrl && (
            <SourcePreviewCard
              goUrl={goUrl}
              sourceName={item.source ?? ""}
              sourceUrl={item.sourceUrl}
              ogTitle={item.ogTitle}
              ogDescription={item.ogDescription}
              ogImage={item.ogImage}
            />
          )}

          {/* Reactions + comment link */}
          {item.wpId && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", paddingTop: "0.6rem", marginTop: "0.5rem", borderTop: "1px solid var(--rule)" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <ReactionBar
                  noBorder
                  itemId={item.wpId}
                  itemType="pulse"
                  initialCounts={item.reactions ?? { love: 0, fire: 0, clap: 0 }}
                  shareUrl={`${typeof window !== "undefined" ? window.location.origin : ""}/feed`}
                />
              </div>
              <button
                onClick={() => setModalOpen(true)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  color: "var(--mute)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "0.75rem",
                  flexShrink: 0,
                  padding: 0,
                  fontFamily: "inherit",
                }}
                aria-label="View comments"
              >
                <MessageCircle size={15} strokeWidth={1.8} />
                {(item.commentCount ?? 0) > 0 && (
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{item.commentCount}</span>
                )}
              </button>
            </div>
          )}
        </article>

        {modalOpen && (
          <>
            <div onClick={closeModal} style={{ position: "fixed", inset: 0, zIndex: 7999, background: "rgba(20,17,13,0.55)" }} />
            <PulseDetailModal item={item} onClose={closeModal} />
          </>
        )}
        <style>{`.pulse-body p { margin: 0 0 0.6em; } .pulse-body p:last-child { margin-bottom: 0; }`}</style>
      </>
    );
  }

  // ── Editorial card — inline excerpt + internal link card ──
  if (item.type === "editorial") {
    const CLAMP_CHARS = 320;
    const text = decodeHtml(item.excerpt ?? "");
    const isLong = text.length > CLAMP_CHARS;
    const displayText = isLong ? text.slice(0, CLAMP_CHARS) + "…" : text;

    return (
      <article style={{
        position: "relative",
        background: "var(--paper)",
        border: "1px solid var(--rule)",
        borderRadius: "12px",
        boxShadow: "0px 1px 3px rgba(20,17,13,0.08), 0px 1px 2px rgba(20,17,13,0.04)",
        margin: "12px 16px",
        padding: "1rem 1.25rem 1.5rem",
        overflow: "hidden",
        minWidth: 0,
      }}>
        {interestMatch && (
          <span style={{
            position: "absolute",
            top: 0,
            right: 0,
            background: "var(--ochre)",
            color: "#fff",
            fontFamily: "var(--font-sans), sans-serif",
            fontSize: "9px",
            fontWeight: 700,
            padding: "2px 8px",
            borderRadius: "9999px",
            zIndex: 10,
            boxShadow: "0px 1px 2px rgba(20,17,13,0.1)",
          }}>
            ✦ For You
          </span>
        )}
        {/* Eyebrow row — plain mono text */}
        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem", alignItems: "center" }}>
          <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ochre)" }}>
            The Culture Brief
          </span>
          {item.category && (
            <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", color: "var(--mute)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
              · {item.category}
            </span>
          )}
          <span style={{ marginLeft: "auto", color: "var(--mute)", fontSize: "0.68rem" }}>{formatDate(item.date)}</span>
        </div>

        {/* Body — clicking navigates to the editorial page */}
        <Link href={item.href} style={{ textDecoration: "none", display: "block" }}>
          <h3 style={{
            color: "var(--ink)",
            fontFamily: "var(--font-fraunces), serif",
            fontSize: "17px",
            fontWeight: 600,
            lineHeight: 1.2,
            marginBottom: "0.5rem",
          }}>
            {item.title}
          </h3>
          {displayText && (
            <p style={{ color: "var(--ink-soft)", fontSize: "14px", lineHeight: 1.6, margin: 0, whiteSpace: "pre-line" }}>
              {displayText}
            </p>
          )}
          {isLong && (
            <span style={{ color: "var(--ochre)", fontSize: "0.78rem", fontWeight: 600, display: "inline-block", marginTop: "0.25rem" }}>
              Read more →
            </span>
          )}
        </Link>

        {/* Internal link card */}
        <InternalLinkCard
          href={item.href}
          label="Moveee Magazine"
          title={item.title}
          description={item.excerpt}
          image={item.image}
        />
      </article>
    );
  }

  // ── Directory card — inline excerpt + detail modal ──
  if (item.type === "directory") {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [modalOpen, setModalOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeModal = useCallback(() => setModalOpen(false), []);

    const CLAMP_CHARS = 280;
    const text = decodeHtml(item.excerpt ?? "");
    const isLong = text.length > CLAMP_CHARS;
    const displayText = isLong ? text.slice(0, CLAMP_CHARS) + "…" : text;

    return (
      <>
        <article style={{
          position: "relative",
          background: "var(--paper)",
          border: "1px solid var(--rule)",
          borderRadius: "12px",
          boxShadow: "0px 1px 3px rgba(20,17,13,0.08), 0px 1px 2px rgba(20,17,13,0.04)",
          margin: "12px 16px",
          padding: "1rem 1.25rem",
          overflow: "hidden",
          minWidth: 0,
        }}>
          {/* Eyebrow row — plain mono text */}
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem", alignItems: "center" }}>
            <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--cat-directory-fg)" }}>
              Directory
            </span>
            {item.entryType && (
              <span style={{ fontFamily: "var(--font-mono), monospace", fontSize: "0.6rem", color: "var(--mute)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                · {item.entryType}
              </span>
            )}
            <span style={{ marginLeft: "auto", color: "var(--mute)", fontSize: "0.68rem" }}>{formatDate(item.date)}</span>
          </div>

          {/* Body — clicking opens modal */}
          <div onClick={() => setModalOpen(true)} style={{ cursor: "pointer" }}>
            <h3 style={{
              color: "var(--ink)",
              fontFamily: "var(--font-fraunces), serif",
              fontSize: "0.97rem",
              fontWeight: 700,
              lineHeight: 1.35,
              marginBottom: "0.5rem",
            }}>
              {item.title}
            </h3>
            {displayText && (
              <p style={{ color: "var(--ink-soft)", fontSize: "14px", lineHeight: 1.6, margin: 0, whiteSpace: "pre-line" }}>
                {displayText}
              </p>
            )}
            {isLong && (
              <span style={{ color: "var(--cat-directory-fg)", fontSize: "0.78rem", fontWeight: 600, display: "inline-block", marginTop: "0.25rem" }}>
                Read more →
              </span>
            )}
          </div>

          {/* Internal link card */}
          <InternalLinkCard
            href={item.href}
            label="Culture Directory"
            title={item.title}
            description={item.excerpt}
            image={item.image}
          />
        </article>
        {modalOpen && (
          <>
            <div onClick={closeModal} style={{ position: "fixed", inset: 0, zIndex: 7999, background: "rgba(20,17,13,0.55)" }} />
            <DirectoryDetailModal item={item} onClose={closeModal} />
          </>
        )}
      </>
    );
  }

  // ── Happening card — inline description + detail modal ──
  if (item.type === "happening") {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [modalOpen, setModalOpen] = useState(false);
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const closeModal = useCallback(() => setModalOpen(false), []);

    const CLAMP_LINES = 5;
    const hasHtmlBody = !!item.body;
    const plainText = hasHtmlBody ? item.body!.replace(/<[^>]+>/g, "") : (item.excerpt ?? "");
    const isLong = plainText.length > 280;
    const typeMeta = TYPE_BADGE.happening;

    const eventDateStr = item.eventDate
      ? new Date(item.eventDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : null;
    const endDateStr = item.endDate
      ? new Date(item.endDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : null;

    return (
      <>
        <article style={{ background: "var(--paper)", borderBottom: "1px solid var(--rule)", padding: "1rem 1.25rem", overflow: "hidden", minWidth: 0 }}>
          {/* Badges row */}
          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginBottom: "0.5rem", alignItems: "center" }}>
            <Badge {...typeMeta} />
            {item.isLiterati && (
              <span style={{
                fontSize: "0.58rem", fontWeight: 700, letterSpacing: "0.04em",
                textTransform: "uppercase", color: "var(--gold)", background: "var(--paper)",
                border: "1px solid var(--gold)", borderRadius: 4, padding: "0.1rem 0.4rem",
              }}>
                🪶 Literati Connect
              </span>
            )}
            {item.eventCategory && (
              <span style={{ fontSize: "0.58rem", color: "var(--gold)", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                {item.eventCategory}
              </span>
            )}
            {eventDateStr && (
              <span style={{ fontSize: "0.62rem", color: "var(--cat-happening-fg)", fontWeight: 600, letterSpacing: "0.03em" }}>
                {eventDateStr}{endDateStr ? ` — ${endDateStr}` : ""}{item.openingHours ? ` · ${item.openingHours}` : ""}
              </span>
            )}
            {(item.location || item.city) && (
              <span style={{ fontSize: "0.58rem", color: "var(--mute)", letterSpacing: "0.04em" }}>
                · {[item.location, item.city].filter(Boolean).join(", ")}
              </span>
            )}
            {item.organiserName && (
              item.organiserSlug ? (
                <Link href={`/directory/${item.organiserSlug}`} onClick={(e) => e.stopPropagation()} style={{ fontSize: "0.58rem", color: "var(--cat-happening-fg)", fontWeight: 600, letterSpacing: "0.04em", textDecoration: "none" }}>
                  · {item.organiserName}
                </Link>
              ) : (
                <span style={{ fontSize: "0.58rem", color: "var(--cat-happening-fg)", fontWeight: 600, letterSpacing: "0.04em" }}>
                  · {item.organiserName}
                </span>
              )
            )}
            <span style={{ marginLeft: "auto", color: "var(--mute)", fontSize: "0.68rem" }}>{formatDate(item.date)}</span>
          </div>

          {/* Body — clicking opens modal */}
          <div onClick={() => setModalOpen(true)} style={{ cursor: "pointer" }}>
            <h3 style={{
              color: "var(--ink)",
              fontFamily: "var(--font-fraunces), serif",
              fontSize: "0.97rem",
              fontWeight: 700,
              lineHeight: 1.35,
              marginBottom: "0.5rem",
            }}>
              {decodeHtml(item.title)}
            </h3>
            {hasHtmlBody ? (
              <div
                className="happening-body"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.body!) }}
                style={{
                  color: "var(--ink-soft)",
                  fontSize: "0.88rem",
                  lineHeight: 1.6,
                  overflow: "hidden",
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: CLAMP_LINES,
                }}
              />
            ) : plainText ? (
              <p style={{ color: "var(--ink-soft)", fontSize: "14px", lineHeight: 1.6, margin: 0, whiteSpace: "pre-line" }}>
                {decodeHtml(plainText)}
              </p>
            ) : null}
            {isLong && (
              <span style={{ color: "var(--cat-happening-fg)", fontSize: "0.78rem", fontWeight: 600, display: "inline-block", marginTop: "0.25rem" }}>
                Read more →
              </span>
            )}
            {item.admission && (
              <div style={{ marginTop: "0.5rem", fontSize: "0.75rem", color: "var(--mute)", fontWeight: 600 }}>
                {item.admission}
              </div>
            )}
          </div>

          {/* Internal link card with image thumbnail */}
          <InternalLinkCard
            href={item.href}
            label="Moveee Happenings"
            title={decodeHtml(item.title)}
            description={item.excerpt}
            image={item.image}
          />
        </article>
        {modalOpen && (
          <>
            <div onClick={closeModal} style={{ position: "fixed", inset: 0, zIndex: 7999, background: "rgba(20,17,13,0.55)" }} />
            <HappeningDetailModal item={item} onClose={closeModal} />
          </>
        )}
        <style>{`.happening-body p { margin: 0 0 0.6em; } .happening-body p:last-child { margin-bottom: 0; }`}</style>
      </>
    );
  }

  return null;
}
