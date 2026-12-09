"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Film, Music, BookOpen, MapPin, LayoutGrid, Sparkles, ArrowRight, ChevronDown } from "lucide-react";
import DirectorySearch from "@/components/composer/DirectorySearch";
import type { InitialEntry, ComposerEntryType } from "@/components/pulse/ComposerModal";

const ComposerModal = dynamic(() => import("@/components/pulse/ComposerModal"), { ssr: false });

// ── Category chip config ──────────────────────────────────────────────────────

type Category = "All" | "Film" | "Music" | "Books" | "Places";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type IconComponent = (props: { size?: number; className?: string }) => any;

const CHIPS: { label: Category; reviewType: string | null; Icon: IconComponent }[] = [
  { label: "All",    reviewType: null,            Icon: LayoutGrid },
  { label: "Film",   reviewType: "film-review",   Icon: Film       },
  { label: "Music",  reviewType: "music-review",  Icon: Music      },
  { label: "Books",  reviewType: "book-review",   Icon: BookOpen   },
  { label: "Places", reviewType: "place-review",  Icon: MapPin     },
];

const CHIP_TYPE_FILTER: Partial<Record<Category, string>> = {
  Film:   "film",
  Music:  "album",
  Books:  "book",
  Places: "place",
};

const CHIP_EXTERNAL_SOURCE: Partial<Record<Category, "tmdb" | "spotify" | "google_books" | "google_places" | "all">> = {
  All:    "all",
  Film:   "tmdb",
  Music:  "spotify",
  Books:  "google_books",
  Places: "google_places",
};

const CHIP_PLACEHOLDER: Partial<Record<Category, string>> = {
  Film:   "Search for a film…",
  Music:  "Search for a song or album…",
  Books:  "Search for a book…",
  Places: "Search for a place or restaurant…",
  All:    "Search for a film, book, song or place…",
};

function resultTypeToEntryType(type: string): ComposerEntryType | null {
  if (type === "film")  return "film";
  if (type === "book")  return "book";
  if (type === "album") return "music";
  if (type === "place") return "place";
  if (type === "game")  return "game";
  if (type === "art")   return "art";
  return null;
}

// ── Data normalization ────────────────────────────────────────────────────────

type CardItem = {
  key: string;
  slug: string;
  href: string;
  title: string;
  creator: string;
  coverUrl: string | null;
  category: string;
  rating: number | null;
  reactions: number;
  excerpt: string;
  reviewer: string;
  takesCount: number;
};

function reviewToCard(post: any): CardItem {
  const m = post.meta ?? {};
  const t = m._template_type ?? "";

  let title    = "";
  let creator  = "";
  let coverUrl = m.community_image_url ?? null;
  let category = "Review";
  let rating: number | null = null;

  if (t === "film-review") {
    title    = m._film_title ?? "";
    creator  = m._film_director ?? "";
    coverUrl = m._film_cover_url ?? coverUrl;
    category = "Film";
    rating   = m._film_overall_rating ? Number(m._film_overall_rating) : null;
  } else if (t === "book-review") {
    title    = m._book_title ?? "";
    creator  = m._book_author ?? "";
    coverUrl = m._book_cover_url ?? coverUrl;
    category = "Books";
    rating   = m._book_overall_rating ? Number(m._book_overall_rating) : null;
  } else if (t === "music-review") {
    title    = m._music_title ?? "";
    creator  = m._music_artist ?? "";
    coverUrl = m._music_cover_url ?? coverUrl;
    category = "Music";
    rating   = m._music_overall_rating ? Number(m._music_overall_rating) : null;
  } else if (t === "place-review") {
    title    = m._location_name ?? "";
    creator  = m.community_author_name ?? "";
    category = "Places";
  }

  const reactions =
    Number(m.reaction_love ?? 0) +
    Number(m.reaction_fire ?? 0) +
    Number(m.reaction_clap ?? 0);

  const dirSlug = m._linked_directory_slug as string | undefined;
  const rawExcerpt = (post.excerpt?.rendered ?? post.content?.rendered ?? "") as string;
  const excerpt = rawExcerpt.replace(/<[^>]+>/g, "").trim().slice(0, 200);
  const reviewer = (m.community_author_name ?? "") as string;
  const takesCount = Number(m._review_count ?? 0);

  return {
    key:      `rv-${post.id ?? post.slug}`,
    slug:     post.slug,
    href:     dirSlug ? `/directory/${dirSlug}` : `/community/${post.slug}`,
    title,
    creator,
    coverUrl,
    category,
    rating,
    reactions,
    excerpt,
    reviewer,
    takesCount,
  };
}

// ── Detail modal item shape ───────────────────────────────────────────────────

type DetailItem = {
  dirId: number;
  dirSlug: string;
  title: string;
  creator: string;
  coverUrl: string | null;
  category: string;
  entryType: string;
  takes: { author: string; rating: number | null; text: string; slug: string }[];
};

function reviewsToDetail(reviews: any[], dirId: number): DetailItem | null {
  const group = reviews.filter((r) => Number(r.meta?._linked_directory_id) === dirId);
  if (!group.length) return null;
  const first = group[0];
  const m = first.meta ?? {};
  const t = m._template_type ?? "";

  let title = "", creator = "", coverUrl: string | null = m.community_image_url ?? null, category = "", entryType = "";
  if (t === "film-review")  { title = m._film_title ?? ""; creator = m._film_director ?? ""; coverUrl = m._film_cover_url ?? coverUrl; category = "Film";   entryType = "film"; }
  else if (t === "book-review")  { title = m._book_title ?? ""; creator = m._book_author ?? ""; coverUrl = m._book_cover_url ?? coverUrl; category = "Books";  entryType = "book"; }
  else if (t === "music-review") { title = m._music_title ?? ""; creator = m._music_artist ?? ""; coverUrl = m._music_cover_url ?? coverUrl; category = "Music";  entryType = "music"; }
  else if (t === "place-review") { title = m._location_name ?? ""; creator = m.community_author_name ?? ""; category = "Places"; entryType = "place"; }

  const takes = group.map((r: any) => {
    const rm = r.meta ?? {};
    return {
      author: rm.community_author_name ?? "Anonymous",
      rating: (rm._film_overall_rating ?? rm._book_overall_rating ?? rm._music_overall_rating)
        ? Number(rm._film_overall_rating ?? rm._book_overall_rating ?? rm._music_overall_rating)
        : null,
      text: r.excerpt?.rendered?.replace(/<[^>]+>/g, "").trim() ?? "",
      slug: r.slug,
    };
  }).filter((tk: { text: string }) => tk.text);

  return {
    dirId,
    dirSlug: m._linked_directory_slug ?? "",
    title, creator, coverUrl, category, entryType, takes,
  };
}

// ── Detail modal ──────────────────────────────────────────────────────────────

function DetailModal({
  item, onClose, onAddTake,
}: {
  item: DetailItem;
  onClose: () => void;
  onAddTake: (item: DetailItem) => void;
}) {
  // Close on backdrop click
  function handleBackdrop(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }
  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="hv-detail-backdrop" onClick={handleBackdrop} role="dialog" aria-modal="true">
      <div className="hv-detail-panel">
        {/* Hero image */}
        <div className="hv-detail-hero">
          {item.coverUrl && (
            <Image src={item.coverUrl} alt={item.title} fill sizes="600px" className="hv-detail-cover" unoptimized />
          )}
          <div className="hv-detail-hero-overlay" />
          <button className="hv-detail-close" onClick={onClose} aria-label="Close">×</button>
          <div className="hv-detail-hero-info">
            <span className="hv-detail-cat">{item.category}</span>
            <h3 className="hv-detail-title">{item.title}</h3>
            {item.creator && (
              <p className="hv-detail-creator">
                {item.creator}
                {item.takes.length > 0 && ` · ${item.takes.length} community take${item.takes.length !== 1 ? "s" : ""}`}
              </p>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="hv-detail-body">
          <div className="hv-detail-takes-header">
            <h4 className="hv-detail-takes-label">Recent Community Takes</h4>
            <button className="hv-detail-add-take" onClick={() => onAddTake(item)}>
              Add yours
            </button>
          </div>

          {item.takes.length === 0 ? (
            <p className="hv-detail-empty">No takes yet — be the first.</p>
          ) : (
            <div className="hv-detail-takes">
              {item.takes.slice(0, 6).map((tk) => (
                <Link key={tk.slug} href={`/community/${tk.slug}`} className="hv-detail-take">
                  <div className="hv-detail-take-top">
                    <span className="hv-detail-take-author">{tk.author}</span>
                    {tk.rating !== null && <span className="hv-detail-take-rating">{"★".repeat(tk.rating)}</span>}
                  </div>
                  {tk.text && <p className="hv-detail-take-text">{tk.text}</p>}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Star display ──────────────────────────────────────────────────────────────

function Stars({ rating }: { rating: number }) {
  return (
    <span className="hv-stars" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= rating ? "hv-star hv-star--on" : "hv-star"}>★</span>
      ))}
    </span>
  );
}

// ── Card ──────────────────────────────────────────────────────────────────────

function DiscoveryCard({ item }: { item: CardItem }) {
  return (
    <Link href={item.href} className="hv-card">
      {/* Image area — landscape h-48 like mockup */}
      <div className="hv-card-img">
        {item.coverUrl ? (
          <Image
            src={item.coverUrl}
            alt={item.title}
            fill
            sizes="(max-width: 640px) 50vw, 25vw"
            className="hv-card-cover"
            unoptimized
          />
        ) : (
          <div className="hv-card-placeholder" aria-hidden="true" />
        )}
        <div className="hv-card-overlay" />
        {/* Top-left: glass category badge */}
        <span className="hv-card-cat-badge">{item.category}</span>
        {/* Top-right: rating badge */}
        {item.rating !== null && (
          <span className="hv-card-rating-badge">★ {item.rating}</span>
        )}
        {/* Bottom: creator + title */}
        <div className="hv-card-img-footer">
          {item.creator && (
            <p className="hv-card-img-creator">{item.category} · {item.creator}</p>
          )}
          <h3 className="hv-card-img-title">{item.title}</h3>
        </div>
      </div>

      {/* Body: quoted excerpt */}
      {item.excerpt && (
        <div className="hv-card-body">
          <p className="hv-card-excerpt">"{item.excerpt}"</p>
        </div>
      )}

      {/* Footer: reviewer + takes count */}
      <div className="hv-card-footer">
        <span className="hv-card-reviewer">{item.reviewer || "Community"}</span>
        {item.takesCount > 0 && (
          <span className="hv-card-takes">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            {item.takesCount.toLocaleString()} takes
          </span>
        )}
      </div>
    </Link>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState({ category }: { category: string }) {
  return (
    <div className="hv-empty">
      <p>No {category === "All" ? "reviews yet" : category.toLowerCase() + " reviews yet"}.</p>
      <Link href="/post/new" className="hv-empty-cta">Be the first to review something →</Link>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  reviews: any[];
}

export function HomeView({ reviews }: Props) {
  const [active, setActive] = useState<Category>("All");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerInitialEntry, setComposerInitialEntry] = useState<InitialEntry | null>(null);
  const [searchEntry, setSearchEntry] = useState<any>(null);
  const [tickerIdx, setTickerIdx] = useState(0);
  const [detailItem, setDetailItem] = useState<DetailItem | null>(null);
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const chip = CHIPS.find((c) => c.label === active) ?? CHIPS[0];

  const allCards: CardItem[] = reviews.map(reviewToCard).filter((c) => c.title);

  const cards: CardItem[] = (chip.reviewType === null
    ? allCards
    : reviews
        .filter((r) => r.meta?._template_type === chip.reviewType)
        .map(reviewToCard)
        .filter((c) => c.title)
  ).slice(0, 6);

  useEffect(() => {
    if (reviews.length === 0) return;
    const id = setInterval(() => setTickerIdx((i) => (i + 1) % Math.min(reviews.length, 10)), 4000);
    return () => clearInterval(id);
  }, [reviews.length]);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setTypeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const tickerReview = reviews[tickerIdx];
  const tickerText = tickerReview
    ? (() => {
        const m = tickerReview.meta ?? {};
        const author = m.community_author_name ?? "Someone";
        const title  = m._film_title ?? m._music_title ?? m._book_title ?? m._location_name ?? tickerReview.title ?? "something";
        const rating = m._film_overall_rating ?? m._music_overall_rating ?? m._book_overall_rating;
        return rating ? `${author} just rated ${title} ${"★".repeat(Number(rating))}` : `${author} reviewed ${title}`;
      })()
    : "Latest culture reviews, right now";

  function handleFeelingCultured() {
    // Prefer reviews linked to a directory entry (shows aggregated takes)
    const pool = reviews.filter((r) => r.meta?._linked_directory_id);
    if (pool.length > 0) {
      const dirIds = [...new Set(pool.map((r: any) => Number(r.meta._linked_directory_id)))];
      const dirId  = dirIds[Math.floor(Math.random() * dirIds.length)];
      const item   = reviewsToDetail(reviews, dirId);
      if (item) { setDetailItem(item); return; }
    }

    // Fallback: pick any review that has a title
    const eligible = reviews.filter((r) => {
      const m = r.meta ?? {};
      return m._film_title || m._book_title || m._music_title || m._location_name;
    });
    if (eligible.length === 0) return;
    const r = eligible[Math.floor(Math.random() * eligible.length)];
    const m = r.meta ?? {};
    const t = m._template_type ?? "";
    let title = "", creator = "", coverUrl: string | null = m.community_image_url ?? null, category = "", entryType = "";
    if (t === "film-review")       { title = m._film_title ?? ""; creator = m._film_director ?? ""; coverUrl = m._film_cover_url ?? coverUrl; category = "Film";   entryType = "film"; }
    else if (t === "book-review")  { title = m._book_title ?? ""; creator = m._book_author ?? ""; coverUrl = m._book_cover_url ?? coverUrl; category = "Books";  entryType = "book"; }
    else if (t === "music-review") { title = m._music_title ?? ""; creator = m._music_artist ?? ""; coverUrl = m._music_cover_url ?? coverUrl; category = "Music";  entryType = "music"; }
    else if (t === "place-review") { title = m._location_name ?? ""; creator = m.community_author_name ?? ""; category = "Places"; entryType = "place"; }
    const rating = m._film_overall_rating ?? m._book_overall_rating ?? m._music_overall_rating;
    setDetailItem({
      dirId: 0,
      dirSlug: m._linked_directory_slug ?? "",
      title, creator, coverUrl, category, entryType,
      takes: [{
        author: m.community_author_name ?? "Anonymous",
        rating: rating ? Number(rating) : null,
        text: (r.content?.rendered ?? r.excerpt?.rendered ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 300),
        slug: r.slug,
      }].filter((tk) => tk.text),
    });
  }

  function handleAddTake(item: DetailItem) {
    setDetailItem(null);
    const entryType = resultTypeToEntryType(
      item.entryType === "music" ? "album" : item.entryType
    );
    if (!entryType) return;
    setComposerInitialEntry({
      entryType,
      entry: {
        id:        item.dirId,
        slug:      item.dirSlug,
        title:     item.title,
        about:     item.creator,
        thumbnail: item.coverUrl,
      },
    });
    setComposerOpen(true);
  }

  function handleSearchSelect(entry: any) {
    if (!entry) { setSearchEntry(null); return; }
    setSearchEntry(entry);
    const entryType = resultTypeToEntryType(entry.type);
    if (!entryType) return;
    setComposerInitialEntry({ entryType, entry });
    setComposerOpen(true);
    setSearchEntry(null); // reset search after opening
  }

  return (
    <div className="hv-root">

      {/* ── Hero section ── */}
      <div className="hv-hero">

        {/* Live ticker pill */}
        <Link href="/feed" className="hv-ticker">
          <span className="hv-ticker-dot" aria-hidden="true">
            <span className="hv-ticker-ping" />
            <span className="hv-ticker-core" />
          </span>
          <span className="hv-ticker-text">{tickerText}</span>
          <ArrowRight size={12} className="hv-ticker-arrow" />
        </Link>

        {/* Logo wordmark — dark img shown in light mode, light img in dark mode */}
        <div className="hv-wordmark" aria-label="Moveee">
          <Image src="/logo-dark.png"  alt="Moveee" width={320} height={80} priority unoptimized className="hv-logo hv-logo--on-light" />
          <Image src="/logo-light.png" alt=""        width={320} height={80} priority unoptimized className="hv-logo hv-logo--on-dark" />
        </div>

        {/* Tagline */}
        <p className="hv-tagline">Discover, review, and talk about the culture moving right now.</p>

        {/* Search bar */}
        <div className="hv-search" ref={typeDropdownRef}>
          <div className="hv-search-pill">
            {/* Type selector — left side of the pill */}
            <button
              className="hv-search-type-btn"
              type="button"
              onClick={() => setTypeDropdownOpen((o) => !o)}
              aria-expanded={typeDropdownOpen}
              aria-haspopup="listbox"
            >
              <chip.Icon size={13} aria-hidden="true" />
              <span className="hv-search-type-label">{active}</span>
              <ChevronDown
                size={11}
                aria-hidden="true"
                className={`hv-search-type-chevron${typeDropdownOpen ? " hv-search-type-chevron--open" : ""}`}
              />
            </button>
            <div className="hv-search-sep" aria-hidden="true" />
            {/* Text input — fills remaining pill space */}
            <div className="hv-search-input-wrap">
              <DirectorySearch
                key={active}
                value={searchEntry}
                onChange={handleSearchSelect}
                typeFilter={CHIP_TYPE_FILTER[active]}
                externalSource={CHIP_EXTERNAL_SOURCE[active]}
                placeholder={CHIP_PLACEHOLDER[active] ?? "Search for something to log…"}
              />
            </div>
          </div>
          {/* Type dropdown */}
          {typeDropdownOpen && (
            <div className="hv-search-type-dd" role="listbox" aria-label="Content type">
              {CHIPS.map(({ label, Icon }) => (
                <button
                  key={label}
                  role="option"
                  aria-selected={active === label}
                  type="button"
                  className={`hv-search-type-option${active === label ? " hv-search-type-option--active" : ""}`}
                  onClick={() => { setActive(label); setTypeDropdownOpen(false); }}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category chips + I'm Feeling Cultured */}
        <div className="hv-chips" role="tablist" aria-label="Browse by category">
          {CHIPS.map(({ label, Icon }) => (
            <button
              key={label}
              role="tab"
              aria-selected={active === label}
              onClick={() => setActive(label)}
              className={`hv-chip${active === label ? " hv-chip--active" : ""}`}
            >
              <Icon size={13} />
              <span className="hv-chip-label">{label}</span>
            </button>
          ))}
          <button className="hv-chip hv-chip--cultured" onClick={handleFeelingCultured}>
            <Sparkles size={13} />
            <span className="hv-chip-label">I&apos;m Feeling Cultured</span>
          </button>
        </div>
      </div>

      {/* ── Section header ── */}
      <div className="hv-section-head-row">
        <h2 className="hv-section-label">
          <span className="hv-section-dot" aria-hidden="true" />
          {active === "All" ? "In the Cultural Zeitgeist" : `${active} Reviews`}
        </h2>
        <Link href="/feed" className="hv-section-feed-link">
          <span>Open live feed</span>
          <ArrowRight size={12} />
        </Link>
      </div>

      {/* ── Grid ── */}
      {cards.length === 0 ? (
        <EmptyState category={active} />
      ) : (
        <div className="hv-grid">
          {cards.map((item) => (
            <DiscoveryCard key={item.key} item={item} />
          ))}
        </div>
      )}

      {/* ── Bottom nav links ── */}
      <nav className="hv-subnav">
        <Link href="/feed" className="hv-subnav-link">Feed</Link>
        <Link href="/magazine/series/culture-edits" className="hv-subnav-link">Lists</Link>
        <Link href="/hub" className="hv-subnav-link">Hubs</Link>
      </nav>

      {/* ── Detail modal (I'm Feeling Cultured) ── */}
      {detailItem && (
        <DetailModal
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onAddTake={handleAddTake}
        />
      )}

      {/* ── Composer modal (opened when user picks a search result) ── */}
      {composerOpen && (
        <ComposerModal
          open={composerOpen}
          onClose={() => { setComposerOpen(false); setComposerInitialEntry(null); }}
          onSuccess={() => { setComposerOpen(false); setComposerInitialEntry(null); }}
          initialEntry={composerInitialEntry ?? undefined}
        />
      )}
    </div>
  );
}
