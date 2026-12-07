"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { openComposer } from "@/lib/composerBus";
import { decodeHtml } from "@/lib/decode-html";
import type { TrendingCategory, TrendingDirectoryEntry } from "@/lib/fetchTrendingDirectory";
import type { RecentlyReviewedByType, RecentlyReviewedEntry } from "@/lib/fetchRecentlyReviewed";

const TYPE_GRADIENT: Record<string, string> = {
  film:  "linear-gradient(135deg, #92400e 0%, #c2410c 50%, #0c0a09 100%)",
  album: "linear-gradient(135deg, #6b21a8 0%, #a21caf 50%, #0c0a09 100%)",
  book:  "linear-gradient(135deg, #065f46 0%, #0d9488 50%, #0c0a09 100%)",
  place: "linear-gradient(135deg, #0e7490 0%, #0f766e 50%, #0c0a09 100%)",
};

const KEY_TO_TYPE: Record<string, string> = {
  film: "film",
  music: "album",
  book: "book",
  place: "place",
};

const TYPE_LABEL: Record<string, string> = {
  film: "Film",
  album: "Music",
  book: "Book",
  place: "Place",
};

// Art tile aspect-ratio modifier per entry type
const TYPE_SHAPE: Record<string, "portrait" | "square" | "landscape"> = {
  film:  "portrait",   // 2:3
  album: "square",     // 1:1
  book:  "portrait",   // 2:3
  place: "landscape",  // 16:10
};

interface AddedItem {
  id: number;
  title: string;
  slug: string;
  entryType: string; // "film" | "album" | "book"
  categoryKey: string; // "film" | "music" | "book"
  thumbnail: string | null;
  creator: string | null;
  rating: number | null;
}

interface TakeItem {
  id: number;
  title: string;
  slug: string;
  href: string | null;
  typeKey: string; // "film" | "music" | "book" | "place"
  thumbnail: string | null;
  creator: string | null;
  rating: number | null;
  reviewerUsername: string;
  excerpt: string;
}

interface Props {
  trendingCategories: TrendingCategory[];
  recentlyReviewed: RecentlyReviewedByType;
  hideRecent?: boolean;
}

function buildAddedItems(cats: TrendingCategory[]): AddedItem[] {
  return cats.flatMap((cat) =>
    cat.entries.map((e: TrendingDirectoryEntry) => ({
      id: e.id,
      title: decodeHtml(e.title),
      slug: e.slug,
      entryType: e.type,
      categoryKey: cat.key,
      thumbnail: e.thumbnail,
      creator: e.creator ? decodeHtml(e.creator) : null,
      rating: e.averageRating,
    }))
  );
}

function buildTakeItems(rv: RecentlyReviewedByType): TakeItem[] {
  const map: Array<[keyof RecentlyReviewedByType, string]> = [
    ["film", "film"],
    ["music", "music"],
    ["book", "book"],
    ["place", "place"],
  ];
  return map.flatMap(([key, typeKey]) =>
    (rv[key] ?? []).map((e: RecentlyReviewedEntry) => ({
      id: e.id,
      title: decodeHtml(e.title),
      slug: e.slug,
      href: e.href ?? null,
      typeKey,
      thumbnail: e.thumbnail,
      creator: e.creator ? decodeHtml(e.creator) : null,
      rating: e.averageRating,
      reviewerUsername: e.recentReview?.reviewerUsername ?? "",
      excerpt: decodeHtml(e.recentReview?.excerpt ?? ""),
    }))
  );
}

const ADDED_FILTERS = ["all", "film", "music", "book", "place"] as const;
const ADDED_FILTER_LABELS: Record<string, string> = {
  all: "All", film: "Film", music: "Music", book: "Books", place: "Places",
};

const TAKES_FILTERS = ["all", "film", "music", "book", "place"] as const;
const TAKES_FILTER_LABELS: Record<string, string> = {
  all: "All", film: "Film", music: "Music", book: "Books", place: "Places",
};

function starString(rating: number | null): string {
  if (rating == null) return "";
  return `★ ${rating.toFixed(1)}`;
}

export function HomepageRecentSection({ trendingCategories, recentlyReviewed }: Omit<Props, "hideRecent">) {
  const { status } = useSession();
  const placeItems: AddedItem[] = recentlyReviewed.place.map((e) => ({
    id: e.id,
    title: decodeHtml(e.title),
    slug: e.slug,
    entryType: "place",
    categoryKey: "place",
    thumbnail: e.thumbnail,
    creator: e.creator ? decodeHtml(e.creator) : null,
    rating: e.averageRating,
  }));
  const allAdded = [...buildAddedItems(trendingCategories), ...placeItems]
    .filter((i) => Boolean(i.thumbnail));
  const [addedFilter, setAddedFilter] = useState<string>("all");
  const filteredAdded = addedFilter === "all"
    ? allAdded
    : allAdded.filter((i) => i.categoryKey === addedFilter);
  const showAdded = filteredAdded.length > 0;

  if (!allAdded.length) return null;

  return (
    <section id="discover" className="hpv3-section">
      <div className="wrap">
        <div className="hpv3-sec-top">
          <div className="hpv3-sec-left">
            <span className="hpv3-sec-title">Recent</span>
            <div className="hpv3-pill-row hpv3-added-pills-desktop">
              {ADDED_FILTERS.map((f) => (
                <button
                  key={f}
                  className={`hpv3-pill${addedFilter === f ? " hpv3-pill--active" : ""}`}
                  onClick={() => setAddedFilter(f)}
                >
                  {ADDED_FILTER_LABELS[f]}
                </button>
              ))}
            </div>
            <div className="hpv3-added-filter-mobile">
              <select
                value={addedFilter}
                onChange={(e) => setAddedFilter(e.target.value)}
                className={`hpv3-added-select${addedFilter !== "all" ? " hpv3-added-select--active" : ""}`}
                aria-label="Filter by type"
              >
                {ADDED_FILTERS.map((f) => (
                  <option key={f} value={f}>{ADDED_FILTER_LABELS[f]}</option>
                ))}
              </select>
              <svg className="hpv3-added-select-caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6"/>
              </svg>
            </div>
          </div>
          <Link href="/directory" className="hpv3-sec-link">Explore all →</Link>
        </div>

        {showAdded && (
          <div className={addedFilter === "all" ? "hpv3-added-masonry" : "hpv3-added-grid"}>
            {filteredAdded.slice(0, 18).map((item) => {
              const gradient = TYPE_GRADIENT[item.entryType] ?? TYPE_GRADIENT.film;
              const shape = TYPE_SHAPE[item.entryType] ?? "square";
              return (
                <div key={item.id} className="hpv3-added-card">
                  <Link href={`/directory/${item.slug}`} style={{ display: "block", textDecoration: "none" }}>
                    <div className={`hpv3-added-art hpv3-added-art--${shape}`} style={{ background: gradient }}>
                      {item.thumbnail && (
                        <>
                          <img src={item.thumbnail} alt={item.title} loading="lazy" />
                          <div className="hpv3-added-art-overlay" />
                        </>
                      )}
                      <div className="hpv3-added-art-top">
                        <span className="hpv3-added-art-rating">{starString(item.rating)}</span>
                      </div>
                      {!item.thumbnail && (
                        <div className="hpv3-added-art-bottom">
                          <div className="hpv3-added-art-label">{item.title}</div>
                        </div>
                      )}
                    </div>
                  </Link>
                  <div className="hpv3-added-info">
                    <Link href={`/directory/${item.slug}`} className="hpv3-added-name">{item.title}</Link>
                    <div className="hpv3-added-sub-row">
                      <span className="hpv3-added-sub">
                        {TYPE_LABEL[item.entryType] ?? item.entryType}
                        {item.creator ? ` · ${item.creator}` : ""}
                      </span>
                      <button
                        className="hpv3-added-review-icon"
                        onClick={() => status === "authenticated"
                          ? openComposer("review")
                          : window.dispatchEvent(new Event("open-auth-modal"))
                        }
                        aria-label="Write a review"
                        title="Write a review"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default function HomepageDiscoveryV3({ trendingCategories, recentlyReviewed, hideRecent = false }: Props) {
  const { status } = useSession();
  const placeItems: AddedItem[] = recentlyReviewed.place.map((e) => ({
    id: e.id,
    title: decodeHtml(e.title),
    slug: e.slug,
    entryType: "place",
    categoryKey: "place",
    thumbnail: e.thumbnail,
    creator: e.creator ? decodeHtml(e.creator) : null,
    rating: e.averageRating,
  }));
  const allAdded = [...buildAddedItems(trendingCategories), ...placeItems]
    .filter((i) => Boolean(i.thumbnail));
  const rawTakes = buildTakeItems(recentlyReviewed);

  // Deduplicate by reviewer so the same person doesn't appear on consecutive cards
  const seenReviewers = new Set<string>();
  const allTakes = rawTakes.filter((t) => {
    if (!t.reviewerUsername) return true;
    if (seenReviewers.has(t.reviewerUsername)) return false;
    seenReviewers.add(t.reviewerUsername);
    return true;
  });

  const [addedFilter, setAddedFilter] = useState<string>("all");
  const [takesFilter, setTakesFilter] = useState<string>("all");

  const filteredAdded = addedFilter === "all"
    ? allAdded
    : allAdded.filter((i) => i.categoryKey === addedFilter);

  const filteredTakes = takesFilter === "all"
    ? allTakes
    : allTakes.filter((i) => i.typeKey === takesFilter);

  const showAdded = filteredAdded.length > 0;
  const showTakes = filteredTakes.length > 0;

  return (
    <>
      {/* ── RECENTLY ADDED ── */}
      {!hideRecent && allAdded.length > 0 && (
        <section id="discover" className="hpv3-section">
          <div className="wrap">
            <div className="hpv3-sec-top">
              <div className="hpv3-sec-left">
                <span className="hpv3-sec-title">Recent</span>
                {/* Desktop: scrollable pills */}
                <div className="hpv3-pill-row hpv3-added-pills-desktop">
                  {ADDED_FILTERS.map((f) => (
                    <button
                      key={f}
                      className={`hpv3-pill${addedFilter === f ? " hpv3-pill--active" : ""}`}
                      onClick={() => setAddedFilter(f)}
                    >
                      {ADDED_FILTER_LABELS[f]}
                    </button>
                  ))}
                </div>
                {/* Mobile: styled select dropdown */}
                <div className="hpv3-added-filter-mobile">
                  <select
                    value={addedFilter}
                    onChange={(e) => setAddedFilter(e.target.value)}
                    className={`hpv3-added-select${addedFilter !== "all" ? " hpv3-added-select--active" : ""}`}
                    aria-label="Filter by type"
                  >
                    {ADDED_FILTERS.map((f) => (
                      <option key={f} value={f}>{ADDED_FILTER_LABELS[f]}</option>
                    ))}
                  </select>
                  <svg className="hpv3-added-select-caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </div>
              </div>
              <Link href="/directory" className="hpv3-sec-link">Explore all →</Link>
            </div>

            {showAdded && (
              <div className={addedFilter === "all" ? "hpv3-added-masonry" : "hpv3-added-grid"}>
                {filteredAdded.slice(0, 18).map((item) => {
                  const gradient = TYPE_GRADIENT[item.entryType] ?? TYPE_GRADIENT.film;
                  const shape = TYPE_SHAPE[item.entryType] ?? "square";
                  return (
                    <div key={item.id} className="hpv3-added-card">
                      {/* Art tile */}
                      <Link href={`/directory/${item.slug}`} style={{ display: "block", textDecoration: "none" }}>
                        <div className={`hpv3-added-art hpv3-added-art--${shape}`} style={{ background: gradient }}>
                          {item.thumbnail && (
                            <>
                              <img src={item.thumbnail} alt={item.title} loading="lazy" />
                              <div className="hpv3-added-art-overlay" />
                            </>
                          )}
                          <div className="hpv3-added-art-top">
                            <span className="hpv3-added-art-rating">{starString(item.rating)}</span>
                          </div>
                          {!item.thumbnail && (
                            <div className="hpv3-added-art-bottom">
                              <div className="hpv3-added-art-label">{item.title}</div>
                            </div>
                          )}
                        </div>
                      </Link>
                      {/* Info row — outside the Link so the review button is tappable */}
                      <div className="hpv3-added-info">
                        <Link href={`/directory/${item.slug}`} className="hpv3-added-name">{item.title}</Link>
                        <div className="hpv3-added-sub-row">
                          <span className="hpv3-added-sub">
                            {TYPE_LABEL[item.entryType] ?? item.entryType}
                            {item.creator ? ` · ${item.creator}` : ""}
                          </span>
                          <button
                            className="hpv3-added-review-icon"
                            onClick={() => status === "authenticated"
                              ? openComposer("review")
                              : window.dispatchEvent(new Event("open-auth-modal"))
                            }
                            aria-label="Write a review"
                            title="Write a review"
                          >
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── PLACES ── */}
      {recentlyReviewed.place.length > 0 && (
        <section className="hpv3-section hpv3-places-section">
          <div className="wrap">
            <div className="hpv3-sec-top">
              <span className="hpv3-sec-title">Places</span>
              <Link href="/directory?type=place" className="hpv3-sec-link">All places →</Link>
            </div>
            <div className="hpv3-places-grid">
              {recentlyReviewed.place.slice(0, 4).map((place) => (
                <Link
                  key={place.id}
                  href={place.href ?? `/directory/${place.slug}`}
                  className="hpv3-place-card"
                >
                  {place.thumbnail && (
                    <img src={place.thumbnail} alt={place.title} loading="lazy" className="hpv3-place-card-img" />
                  )}
                  <div className="hpv3-place-card-overlay" />
                  <div className="hpv3-place-card-top">
                    {place.creator && (
                      <span className="hpv3-place-card-city">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 13-8 13s-8-7-8-13a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>
                        {decodeHtml(place.creator)}
                      </span>
                    )}
                    {place.averageRating != null && (
                      <span className="hpv3-place-card-rating">★ {place.averageRating.toFixed(1)}</span>
                    )}
                  </div>
                  <div className="hpv3-place-card-bottom">
                    <div className="hpv3-place-card-name">{decodeHtml(place.title)}</div>
                    {place.recentReview?.excerpt && (
                      <div className="hpv3-place-card-excerpt">{decodeHtml(place.recentReview.excerpt)}</div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── COMMUNITY TAKES ── */}
      {allTakes.length > 0 && (
        <section id="takes" className="hpv3-section">
          <div className="wrap">
            <div className="hpv3-sec-top">
              <div className="hpv3-sec-left">
                <span className="hpv3-sec-title">Reviews</span>
                {/* Desktop: scrollable pills */}
                <div className="hpv3-pill-row hpv3-added-pills-desktop">
                  {TAKES_FILTERS.map((f) => (
                    <button
                      key={f}
                      className={`hpv3-pill${takesFilter === f ? " hpv3-pill--active" : ""}`}
                      onClick={() => setTakesFilter(f)}
                    >
                      {TAKES_FILTER_LABELS[f]}
                    </button>
                  ))}
                </div>
                {/* Mobile: styled select dropdown */}
                <div className="hpv3-added-filter-mobile">
                  <select
                    value={takesFilter}
                    onChange={(e) => setTakesFilter(e.target.value)}
                    className={`hpv3-added-select${takesFilter !== "all" ? " hpv3-added-select--active" : ""}`}
                    aria-label="Filter by type"
                  >
                    {TAKES_FILTERS.map((f) => (
                      <option key={f} value={f}>{TAKES_FILTER_LABELS[f]}</option>
                    ))}
                  </select>
                  <svg className="hpv3-added-select-caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 9l6 6 6-6"/>
                  </svg>
                </div>
              </div>
              <button className="hpv3-sec-link" onClick={() => openComposer("review")}>+ Post take</button>
            </div>

            {showTakes && (
              <div className="hpv3-takes-grid">
                {filteredTakes.slice(0, 9).map((take) => {
                  const entryType = KEY_TO_TYPE[take.typeKey] ?? take.typeKey;
                  const gradient = TYPE_GRADIENT[entryType] ?? TYPE_GRADIENT.film;
                  const shape = TYPE_SHAPE[entryType] ?? "square";
                  const typeLabel = TYPE_LABEL[entryType] ?? take.typeKey;
                  const entryHref = take.href ?? `/directory/${take.slug}`;
                  const ratingDisplay = take.rating != null
                    ? Array(Math.round(take.rating)).fill("★").join("").slice(0, 5)
                    : "★★★★★";

                  /* Place entries keep the original vertical (banner-top) card */
                  if (shape === "landscape") {
                    return (
                      <article key={take.id} className="hpv3-take-card hpv3-take-card--vertical">
                        <Link href={entryHref} className="hpv3-take-art" style={{ background: gradient }}>
                          {take.thumbnail && (
                            <>
                              <img
                                src={take.thumbnail}
                                alt={take.title}
                                loading="lazy"
                                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                              />
                              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,.7) 0%, rgba(0,0,0,.15) 60%, transparent 100%)" }} />
                            </>
                          )}
                          <span className="hpv3-take-type-badge" style={{ position: "relative" }}>{typeLabel}</span>
                          <span className="hpv3-take-art-title" style={{ position: "relative" }}>{take.title}</span>
                          <span className="hpv3-take-art-stars" style={{ position: "relative" }}>{ratingDisplay}</span>
                        </Link>
                        <div className="hpv3-take-body">
                          <div className="hpv3-take-meta-row">
                            <span className="hpv3-take-meta">
                              {typeLabel}{take.creator ? ` · ${take.creator}` : ""}
                            </span>
                            {take.reviewerUsername && (
                              <Link href={`/connect/${take.reviewerUsername}`} className="hpv3-take-user">
                                @{take.reviewerUsername}
                              </Link>
                            )}
                          </div>
                          {take.excerpt && <p className="hpv3-take-quote">"{take.excerpt}"</p>}
                        </div>
                        <div className="hpv3-take-actions">
                          <Link href={entryHref} className="hpv3-take-read-link">More →</Link>
                        </div>
                      </article>
                    );
                  }

                  /* Film / Music / Book — horizontal left-thumbnail card */
                  return (
                    <article key={take.id} className="hpv3-take-card">
                      <Link
                        href={entryHref}
                        className={`hpv3-take-left-art hpv3-take-left-art--${shape}`}
                        style={{ background: gradient }}
                      >
                        {take.thumbnail && (
                          <img src={take.thumbnail} alt={take.title} loading="lazy" />
                        )}
                        <span className="hpv3-take-type-badge">{typeLabel}</span>
                      </Link>
                      <div className="hpv3-take-right">
                        <div className="hpv3-take-right-top">
                          <div className="hpv3-take-title-row">
                            <Link href={entryHref} className="hpv3-take-title">{take.title}</Link>
                            <span className="hpv3-take-stars">{ratingDisplay}</span>
                          </div>
                          <div className="hpv3-take-meta-row">
                            <span className="hpv3-take-meta">
                              {typeLabel}{take.creator ? ` · ${take.creator}` : ""}
                            </span>
                            {take.reviewerUsername && (
                              <Link href={`/connect/${take.reviewerUsername}`} className="hpv3-take-user">
                                @{take.reviewerUsername}
                              </Link>
                            )}
                          </div>
                          {take.excerpt && <p className="hpv3-take-quote">"{take.excerpt}"</p>}
                        </div>
                        <div className="hpv3-take-actions">
                          <Link href={entryHref} className="hpv3-take-read-link">More →</Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
