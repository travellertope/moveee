"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Film, Music, BookOpen, MapPin, LayoutGrid, Sparkles, ArrowRight } from "lucide-react";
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

const CHIP_EXTERNAL_SOURCE: Partial<Record<Category, "tmdb" | "spotify" | "google_books" | "google_places">> = {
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

  return {
    key:      `rv-${post.id ?? post.slug}`,
    slug:     post.slug,
    href:     `/community/${post.slug}`,
    title,
    creator,
    coverUrl,
    category,
    rating,
    reactions,
  };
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
        <div className="hv-card-overlay">
          <span className="hv-card-cat">{item.category}</span>
        </div>
      </div>
      <div className="hv-card-body">
        <p className="hv-card-creator">{item.creator}</p>
        <h3 className="hv-card-title">{item.title}</h3>
        {item.rating !== null && <Stars rating={item.rating} />}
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

  const chip = CHIPS.find((c) => c.label === active) ?? CHIPS[0];

  const allCards: CardItem[] = reviews.map(reviewToCard).filter((c) => c.title);

  const cards: CardItem[] = chip.reviewType === null
    ? allCards
    : reviews
        .filter((r) => r.meta?._template_type === chip.reviewType)
        .map(reviewToCard)
        .filter((c) => c.title);

  useEffect(() => {
    if (reviews.length === 0) return;
    const id = setInterval(() => setTickerIdx((i) => (i + 1) % Math.min(reviews.length, 10)), 4000);
    return () => clearInterval(id);
  }, [reviews.length]);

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
    // Pick a random review that has a linked directory entry
    const pool = reviews.filter((r) => r.meta?._linked_directory_id && r.meta?._linked_directory_slug);
    if (pool.length === 0) return;
    const r   = pool[Math.floor(Math.random() * pool.length)];
    const m   = r.meta ?? {};
    const t   = m._template_type ?? "";

    const entryType = resultTypeToEntryType(
      t === "film-review"  ? "film"  :
      t === "book-review"  ? "book"  :
      t === "music-review" ? "album" :
      t === "place-review" ? "place" : ""
    );
    if (!entryType) return;

    const title     = m._film_title ?? m._music_title ?? m._book_title ?? m._location_name ?? "";
    const about     = m._film_director ?? m._music_artist ?? m._book_author ?? "";
    const thumbnail = m._film_cover_url ?? m._music_cover_url ?? m._book_cover_url ?? m.community_image_url ?? null;

    setComposerInitialEntry({
      entryType,
      entry: {
        id:        Number(m._linked_directory_id),
        slug:      m._linked_directory_slug,
        title,
        about,
        thumbnail,
        type:      entryType,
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

        {/* Logo wordmark */}
        <picture className="hv-wordmark" aria-label="Moveee">
          <source media="(prefers-color-scheme: dark)" srcSet="/logo-dark.png" />
          <Image src="/logo-light.png" alt="Moveee" width={160} height={44} priority unoptimized />
        </picture>

        {/* Tagline */}
        <p className="hv-tagline">Discover, review, and talk about the culture moving right now.</p>

        {/* Search bar */}
        <div className="hv-search">
          <DirectorySearch
            value={searchEntry}
            onChange={handleSearchSelect}
            typeFilter={CHIP_TYPE_FILTER[active]}
            externalSource={CHIP_EXTERNAL_SOURCE[active]}
            placeholder={CHIP_PLACEHOLDER[active] ?? "Search for something to log…"}
          />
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

      {/* ── Trending label ── */}
      <h2 className="hv-section-label">
        {active === "All" ? "Latest reviews" : `Latest in ${active}`}
      </h2>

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
