"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";

// ── Category chip config ──────────────────────────────────────────────────────

type Category = "All" | "Film" | "Music" | "Books" | "Places";

const CHIPS: { label: Category; wpCategory: string; reviewType?: string }[] = [
  { label: "All",    wpCategory: "",        reviewType: undefined },
  { label: "Film",   wpCategory: "film",    reviewType: "film-review" },
  { label: "Music",  wpCategory: "music",   reviewType: "music-review" },
  { label: "Books",  wpCategory: "books",   reviewType: "book-review" },
  { label: "Places", wpCategory: "places",  reviewType: "place-review" },
];

/** Minimum editorial cards before reviews are injected as fallback. */
const FALLBACK_THRESHOLD = 3;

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
  source: "editorial" | "review";
};

function editorialToCard(post: any): CardItem {
  const category =
    post.categories?.nodes?.[0]?.name ??
    post.tags?.nodes?.[0]?.name ??
    "Culture";
  return {
    key:      `ed-${post.id ?? post.slug}`,
    slug:     post.slug,
    href:     `/${post.slug}`,
    title:    post.title ?? "",
    creator:  post.author?.node?.name ?? "",
    coverUrl: post.featuredImage?.node?.sourceUrl ?? null,
    category,
    rating:   null,
    source:   "editorial",
  };
}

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

  return {
    key:      `rv-${post.id ?? post.slug}`,
    slug:     post.slug,
    href:     `/community/${post.slug}`,
    title,
    creator,
    coverUrl,
    category,
    rating,
    source:   "review",
  };
}

function filterEditorial(posts: any[], chip: (typeof CHIPS)[number]): any[] {
  if (chip.label === "All") return posts;
  return posts.filter((p) =>
    (p.categories?.nodes ?? []).some(
      (c: any) => c.slug?.toLowerCase() === chip.wpCategory ||
                  c.name?.toLowerCase() === chip.label.toLowerCase()
    ) ||
    (p.tags?.nodes ?? []).some(
      (t: any) => t.slug?.toLowerCase() === chip.wpCategory
    )
  );
}

function filterReviews(reviews: any[], chip: (typeof CHIPS)[number]): any[] {
  if (chip.label === "All") return reviews;
  return reviews.filter((r) => r.meta?._template_type === chip.reviewType);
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
          {item.source === "review" && (
            <span className="hv-card-badge">Member review</span>
          )}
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
      <p>No {category === "All" ? "trending items" : category.toLowerCase() + " picks"} right now.</p>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  editorial: any[];
  reviews: any[];
}

export function HomeView({ editorial, reviews }: Props) {
  const [active, setActive] = useState<Category>("All");

  const chip = CHIPS.find((c) => c.label === active) ?? CHIPS[0];

  const filteredEditorial = filterEditorial(editorial, chip);
  const cards: CardItem[] = filteredEditorial.map(editorialToCard);

  // Inject latest reviews as fallback when editorial is sparse
  if (cards.length < FALLBACK_THRESHOLD) {
    const filteredReviews = filterReviews(reviews, chip);
    const needed = Math.max(0, 8 - cards.length);
    cards.push(...filteredReviews.slice(0, needed).map(reviewToCard));
  }

  return (
    <div className="hv-root">
      {/* ── Category chips ── */}
      <div className="hv-chips" role="tablist" aria-label="Browse by category">
        {CHIPS.map((c) => (
          <button
            key={c.label}
            role="tab"
            aria-selected={active === c.label}
            onClick={() => setActive(c.label)}
            className={`hv-chip${active === c.label ? " hv-chip--active" : ""}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* ── Trending label ── */}
      <div className="hv-section-head">
        <h2 className="hv-section-label">
          {active === "All" ? "Trending now" : `Trending in ${active}`}
        </h2>
        {cards.some((c) => c.source === "review") && cards.filter((c) => c.source === "editorial").length < FALLBACK_THRESHOLD && (
          <p className="hv-fallback-note">Showing latest member reviews</p>
        )}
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
        {/* Lists: wire to /magazine/[slug] once category slug is confirmed */}
        <Link href="/magazine" className="hv-subnav-link">Lists</Link>
        <Link href="/hub" className="hv-subnav-link">Circles</Link>
      </nav>
    </div>
  );
}
