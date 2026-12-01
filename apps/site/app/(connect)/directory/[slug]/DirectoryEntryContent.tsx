"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import EntryActionBar from "./EntryActionBar";
import SocialProofLine from "./SocialProofLine";
import DirectoryFollowButton from "./DirectoryFollowButton";
import BookMoodPace from "./BookMoodPace";
import StoopProximityBanner from "./StoopProximityBanner";
import DirectoryLightboxImage from "./DirectoryLightboxImage";
import AudioPreviewButton from "@/components/pulse/AudioPreviewButton";
import ContentGate from "@/components/ContentGate";
import { sanitizeHtml } from "@/lib/sanitize";
import { decodeHtml } from "@/lib/decode-html";
import type { DirectoryEvent, PersonWork } from "@/lib/wp";

const REVIEW_TYPES = new Set(["film","book","album","tv-series","food","place","artwork"]);

const TYPE_THUMB: Record<string, { emoji: string; bg: string }> = {
  film:        { emoji: "🎬", bg: "#1a1a2e" },
  book:        { emoji: "📖", bg: "#2d4a3e" },
  album:       { emoji: "🎵", bg: "#2a1a3e" },
  food:        { emoji: "🍽️", bg: "#3e2a1a" },
  place:       { emoji: "📍", bg: "#1a2d3e" },
  artwork:     { emoji: "🎨", bg: "#3e1a2a" },
  "tv-series": { emoji: "📺", bg: "#1a3e2a" },
  genre:       { emoji: "🎶", bg: "#2a3e1a" },
  movement:    { emoji: "✊", bg: "#3e2a2a" },
  concept:     { emoji: "💭", bg: "#1a2a3e" },
  fashion:     { emoji: "👗", bg: "#3e1a3a" },
};

function getInitials(name: string): string {
  return name
    .replace(/<[^>]*>/g, "")
    .trim()
    .split(/\s+/)
    .map(w => w[0]?.toUpperCase() ?? "")
    .slice(0, 2)
    .join("");
}

function parseCast(s: string): string[] {
  return s.split(/[,;]/).map(s => s.trim()).filter(Boolean).slice(0, 12);
}

type Tab = "overview" | "reviews" | "directory" | "quotes";

export interface DirectoryEntryContentProps {
  entry: any;
  typeSlug: string;
  typeLabel: string;
  img: string | null;
  coverAspect: "square" | "portrait";
  creatorLine: string | null;
  quoteAuthorName: string | null;
  tagPills: string[];
  infoboxFields: Array<{ label: string; key: string }>;
  infobox: Record<string, string>;
  interests: any[];
  works: Array<{ title: string; imageUrl: string }>;
  personWorks: PersonWork[];
  communityPosts: any[];
  communitySummary: any;
  directoryQuotes: any[];
  directoryEvents: DirectoryEvent[];
  relatedEntries: any[];
  slug: string;
  quoteLinkRole: "author" | "source";
  quoteLinkType: string;
  isLoggedIn: boolean;
  canView: boolean;
  accessLevel: string;
  websiteUrl: string;
  instagramHandle: string;
  twitterHandle: string;
  date: string | null;
}

export default function DirectoryEntryContent({
  entry, typeSlug, typeLabel, img, coverAspect, creatorLine, quoteAuthorName,
  tagPills, infoboxFields, infobox, interests, works, personWorks,
  communityPosts, communitySummary, directoryQuotes, directoryEvents, relatedEntries,
  slug, quoteLinkRole, quoteLinkType, isLoggedIn, canView, accessLevel,
  websiteUrl, instagramHandle, twitterHandle, date,
}: DirectoryEntryContentProps) {

  const hasReviews = REVIEW_TYPES.has(typeSlug);
  const hasPersonWorks = typeSlug === "person" && personWorks.length > 0;

  const tabs: Tab[] = ["overview"];
  if (hasPersonWorks) tabs.push("directory");
  if (hasReviews) tabs.push("reviews");
  tabs.push("quotes");

  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);

  const entryTitle = decodeHtml(entry.title ?? "").replace(/<[^>]*>/g, "");
  const initials = getInitials(entryTitle);
  const isPersonType = typeSlug === "person";

  const avgRating = communitySummary.average_rating ?? null;
  const reviewCount = communitySummary.total_posts ?? 0;
  const quoteCount = directoryQuotes.length;

  // Parse cast from infobox starring field
  const castList = infobox["starring"] ? parseCast(infobox["starring"]) : [];

  // Key facts (excluding starring, up to 8 filled rows)
  const keyFacts = infoboxFields
    .filter(f => f.key !== "starring" && infobox[f.key])
    .slice(0, 8);

  // Synopsis from excerpt
  const synopsisRaw = entry.excerpt
    ? entry.excerpt.replace(/<[^>]*>/g, "").trim()
    : "";
  const SYNOPSIS_PREVIEW_LEN = 320;
  const synopsisLong = synopsisRaw.length > SYNOPSIS_PREVIEW_LEN;
  const synopsis = synopsisExpanded || !synopsisLong
    ? synopsisRaw
    : synopsisRaw.slice(0, SYNOPSIS_PREVIEW_LEN).trimEnd() + "…";

  const TAB_LABELS: Record<Tab, string> = {
    overview: "Overview",
    reviews: "Reviews",
    directory: "In the Directory",
    quotes: "Quotes",
  };

  const RELATED_BADGE: Record<string, { emoji: string; color: string }> = {
    film:        { emoji: "🎬", color: "#1a1a2e" },
    book:        { emoji: "📖", color: "#2d4a3e" },
    album:       { emoji: "🎵", color: "#2a1a3e" },
    food:        { emoji: "🍽️", color: "#3e2a1a" },
    place:       { emoji: "📍", color: "#1a2d3e" },
    person:      { emoji: "👤", color: "#2e2a1a" },
    artwork:     { emoji: "🎨", color: "#3e1a2a" },
    "tv-series": { emoji: "📺", color: "#1a3e2a" },
    genre:       { emoji: "🎶", color: "#2a3e1a" },
    movement:    { emoji: "✊", color: "#3e2a2a" },
    concept:     { emoji: "💭", color: "#1a2a3e" },
    fashion:     { emoji: "👗", color: "#3e1a3a" },
  };

  return (
    <div className="dir-entry-page">

      {/* Back nav */}
      <div className="de-nav">
        <Link href="/directory" className="de-back-link">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 2L4 7l5 5"/>
          </svg>
          Directory
        </Link>
      </div>

      {/* ── Dark hero ── */}
      <div className="de-hero">
        <div className="de-hero-inner">

          {/* Thumbnail */}
          {isPersonType ? (
            <div className="de-monogram">
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt={entryTitle} className="de-monogram-img" />
              ) : (
                <span className="de-monogram-initials">{initials}</span>
              )}
            </div>
          ) : (
            <div className={`de-thumb de-thumb--${coverAspect}${typeSlug === "book" ? " de-thumb--book" : ""}`}>
              {(typeSlug === "film" || typeSlug === "album") && entry.externalPreviewUrl ? (
                <AudioPreviewButton src={entry.externalPreviewUrl} coverUrl={img ?? undefined} fill />
              ) : img ? (
                <DirectoryLightboxImage className="de-thumb-link" src={img} alt={entryTitle}>
                  <Image src={img} alt={entryTitle} fill style={{ objectFit: "cover" }} sizes="84px" priority />
                </DirectoryLightboxImage>
              ) : (() => {
                const t = TYPE_THUMB[typeSlug];
                return (
                  <div className="de-thumb-placeholder" style={t ? { background: t.bg } : undefined}>
                    {t && <span className="de-thumb-placeholder-emoji" aria-hidden="true">{t.emoji}</span>}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Metadata */}
          <div className="de-meta">
            <span className="de-type-badge">{typeLabel}</span>
            <h1 className="de-title" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.title) }} />
            {creatorLine && <p className="de-creator">{creatorLine}</p>}
            {tagPills.length > 0 && (
              <div className="de-pills">
                {tagPills.map((p, i) => <span key={i} className="de-pill">{p}</span>)}
              </div>
            )}
            {avgRating !== null && avgRating > 0 && (
              <div className="de-rating-badge">
                <span className="de-rating-stars">{"★".repeat(Math.round(avgRating))}</span>
                <span className="de-rating-num">{avgRating.toFixed(1)}</span>
                {reviewCount > 0 && <span className="de-rating-count">({reviewCount})</span>}
              </div>
            )}
          </div>
        </div>

        {/* Action bar embedded in hero */}
        {entry.databaseId && (
          <div className="de-action-wrap">
            <EntryActionBar
              directoryId={entry.databaseId}
              isLoggedIn={isLoggedIn}
              slug={slug}
              entryTitle={entryTitle}
              quoteLinkRole={quoteLinkRole}
              quoteLinkType={quoteLinkType || undefined}
              typeSlug={typeSlug}
              prefilledAuthor={quoteAuthorName || undefined}
            />
          </div>
        )}
      </div>

      {/* ── Tab navigation ── */}
      <div className="de-tabs-nav" role="tablist">
        {tabs.map(tab => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            className={`de-tab${activeTab === tab ? " de-tab--active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {TAB_LABELS[tab]}
            {tab === "reviews" && reviewCount > 0 && <span className="de-tab-count">{reviewCount}</span>}
            {tab === "quotes"  && quoteCount > 0  && <span className="de-tab-count">{quoteCount}</span>}
            {tab === "directory" && personWorks.length > 0 && <span className="de-tab-count">{personWorks.length}</span>}
          </button>
        ))}
      </div>

      {/* ── Tab panels ── */}
      <div className="de-panels">

        {/* ── OVERVIEW ── */}
        {activeTab === "overview" && (
          <div className="de-panel" role="tabpanel">
            <div className="de-panel-inner">

              {/* Synopsis */}
              {synopsisRaw && (
                <div className="de-synopsis">
                  <p>{synopsis}</p>
                  {synopsisLong && (
                    <button className="de-synopsis-toggle" onClick={() => setSynopsisExpanded(v => !v)}>
                      {synopsisExpanded ? "Show less" : "Read more"}
                    </button>
                  )}
                </div>
              )}

              {/* Full body content (gated if needed) */}
              {entry.content && (
                canView ? (
                  <div className="dir-single-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.content) }} />
                ) : !synopsisRaw ? (
                  <ContentGate accessLevel={accessLevel as "member-only" | "patron-only"} isLoggedIn={isLoggedIn} callbackUrl={`/directory/${slug}`} />
                ) : null
              )}
              {!entry.content && !canView && accessLevel && (
                <ContentGate accessLevel={accessLevel as "member-only" | "patron-only"} isLoggedIn={isLoggedIn} callbackUrl={`/directory/${slug}`} />
              )}

              {/* Cast strip — film / tv-series */}
              {castList.length > 0 && (
                <div className="de-credits-section">
                  <h2 className="de-section-label">Cast</h2>
                  <div className="de-credits-strip">
                    {castList.map((name, i) => (
                      <span key={i} className="de-credit-chip">{name}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected works strip — person type */}
              {isPersonType && works.length > 0 && (
                <div className="de-credits-section">
                  <h2 className="de-section-label">Selected Works</h2>
                  <div className="de-credits-strip">
                    {works.map((w, i) => (
                      <span key={i} className="de-credit-chip">{w.title}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Facts grid */}
              {keyFacts.length > 0 && (
                <div className="de-facts-section">
                  <h2 className="de-section-label">Details</h2>
                  <div className="de-facts-grid">
                    {keyFacts.map(({ label, key }) => (
                      <div key={key} className="de-fact">
                        <div className="de-fact-label">{label}</div>
                        <div className="de-fact-value">{infobox[key]}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Book mood/pace */}
              {typeSlug === "book" && entry.databaseId && (
                <BookMoodPace directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
              )}

              {/* Social proof + follow pill */}
              {entry.databaseId && (
                <div className="de-social-row">
                  <SocialProofLine directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
                  {!["person","movement","artwork","genre","concept","fashion"].includes(typeSlug) && (
                    <DirectoryFollowButton directoryId={entry.databaseId} entryType={typeSlug} isLoggedIn={isLoggedIn} />
                  )}
                </div>
              )}

              {/* Stoop proximity */}
              {typeSlug === "place" && entry.databaseId && (
                <StoopProximityBanner directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
              )}

              {/* External links */}
              {(websiteUrl || instagramHandle || twitterHandle) && (
                <div className="de-ext-links">
                  {websiteUrl && (
                    <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="de-ext-link">
                      {websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗
                    </a>
                  )}
                  {instagramHandle && (
                    <a href={`https://instagram.com/${instagramHandle.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="de-ext-link">
                      @{instagramHandle.replace(/^@/, "")} ↗
                    </a>
                  )}
                  {twitterHandle && (
                    <a href={`https://x.com/${twitterHandle.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="de-ext-link">
                      @{twitterHandle.replace(/^@/, "")} ↗
                    </a>
                  )}
                </div>
              )}

              {/* Upcoming Events */}
              {directoryEvents.length > 0 && (
                <div className="de-events-section">
                  <h2 className="de-section-label">Upcoming Events</h2>
                  <div className="de-events-list">
                    {directoryEvents.map(ev => {
                      const evDate = ev.event_date
                        ? new Date(ev.event_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                        : null;
                      const endDate = ev.end_date
                        ? new Date(ev.end_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                        : null;
                      return (
                        <Link key={ev.id} href={ev.href} className="de-event-card">
                          {ev.image && (
                            <DirectoryLightboxImage
                              src={ev.image}
                              alt={ev.title}
                              style={{ width: 56, height: 56, borderRadius: "var(--radius-md,4px)", flexShrink: 0, overflow: "hidden" }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={ev.image} alt={ev.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} loading="lazy" />
                            </DirectoryLightboxImage>
                          )}
                          <div className="de-event-info">
                            {evDate && (
                              <span className="de-event-date">
                                {evDate}{endDate && endDate !== evDate ? ` — ${endDate}` : ""}
                              </span>
                            )}
                            <p className="de-event-title">{ev.title}</p>
                            {(ev.location || ev.city) && (
                              <p className="de-event-loc">
                                {[ev.location, ev.city].filter(Boolean).join(", ")}
                                {ev.admission ? ` · ${ev.admission}` : ""}
                              </p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              {date && <p className="de-date">Added {date}</p>}

            </div>
          </div>
        )}

        {/* ── IN THE DIRECTORY (person) ── */}
        {activeTab === "directory" && (
          <div className="de-panel" role="tabpanel">
            <div className="de-panel-inner">
              {personWorks.length === 0 ? (
                <div className="de-empty-state">
                  <p className="de-empty-text">Nothing in the directory yet.</p>
                  <p className="de-empty-sub">Works by this person will appear here when added.</p>
                </div>
              ) : (() => {
                const TYPE_LABEL: Record<string, string> = {
                  album: "Albums", book: "Books", film: "Films", "tv-series": "TV Series", artwork: "Artworks",
                };
                const groups: Record<string, PersonWork[]> = {};
                for (const w of personWorks) {
                  if (!groups[w.type]) groups[w.type] = [];
                  groups[w.type].push(w);
                }
                const order = ["album", "book", "film", "tv-series", "artwork"];
                const sorted = order.filter(t => groups[t]).concat(
                  Object.keys(groups).filter(t => !order.includes(t))
                );
                return sorted.map(type => (
                  <div key={type} className="de-works-group">
                    <h3 className="de-section-label">{TYPE_LABEL[type] ?? type}</h3>
                    <div className="dir-person-works-grid">
                      {groups[type].map(w => (
                        <Link key={w.id} href={`/directory/${w.slug}`} className="dir-person-work-card">
                          <div className="dir-person-work-cover">
                            {w.thumbnail ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={w.thumbnail} alt="" className="dir-person-work-img" loading="lazy" />
                            ) : (
                              <div className="dir-person-work-placeholder" />
                            )}
                          </div>
                          <div className="dir-person-work-info">
                            <span className="dir-person-work-title">{w.title}</span>
                            {w.year && <span className="dir-person-work-year">{w.year}</span>}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        )}

        {/* ── REVIEWS ── */}
        {activeTab === "reviews" && (
          <div className="de-panel" role="tabpanel">
            <div className="de-panel-inner">
              {avgRating !== null && reviewCount > 0 && (
                <div className="de-reviews-summary">
                  <span className="de-reviews-stars">{"★".repeat(Math.round(avgRating))}{"☆".repeat(5 - Math.round(avgRating))}</span>
                  <span className="de-reviews-score">{avgRating.toFixed(1)}</span>
                  <span className="de-reviews-label">{reviewCount} {reviewCount === 1 ? "review" : "reviews"}</span>
                </div>
              )}

              {communityPosts.length === 0 ? (
                <div className="de-empty-state">
                  <p className="de-empty-text">No reviews yet.</p>
                  <p className="de-empty-sub">Be the first to share your take on this {typeLabel.toLowerCase()}.</p>
                </div>
              ) : (
                <div className="dir-community-posts">
                  {communityPosts.map(post => (
                    <div key={post.id} className={`dir-community-card dir-community-card--${post.template_type}`}>
                      <div className="dir-community-card-header">
                        <DirectoryLightboxImage
                          src={post.author.avatar}
                          alt={post.author.name}
                          style={{ display: "inline-block", width: 32, height: 32, flexShrink: 0 }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={post.author.avatar} alt="" className="dir-community-avatar" width={32} height={32} />
                        </DirectoryLightboxImage>
                        <div className="dir-community-card-meta">
                          <span className="dir-community-author">{post.author.name}</span>
                          {post.author.tier === "patron" && <span className="dir-community-pro-badge">Pro</span>}
                          <span className="dir-community-date">
                            · {new Date(post.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </div>
                        {post.star_rating && (
                          <div className="dir-community-star-rating">
                            {"★".repeat(post.star_rating)}{"☆".repeat(5 - post.star_rating)}
                          </div>
                        )}
                      </div>
                      <p className="dir-community-content">{post.content}</p>
                      <div className="dir-community-card-footer">
                        {Object.keys(post.reactions ?? {}).length > 0 && (
                          <div className="dir-community-reactions">
                            {Object.entries(post.reactions).map(([emoji, count]) =>
                              (count as number) > 0 ? (
                                <span key={emoji} className="dir-community-reaction">{emoji} {count as number}</span>
                              ) : null
                            )}
                          </div>
                        )}
                        {post.slug && (
                          <a href={`/community/${post.slug}`} className="dir-community-read-more">Read full post →</a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── QUOTES ── */}
        {activeTab === "quotes" && (
          <div className="de-panel" role="tabpanel">
            <div className="de-panel-inner">
              {directoryQuotes.length === 0 ? (
                <div className="de-empty-state">
                  <p className="de-empty-text">No lines saved yet.</p>
                  <p className="de-empty-sub">Save a memorable line from this {typeLabel.toLowerCase()}.</p>
                </div>
              ) : (
                <div className="dir-quotes">
                  {directoryQuotes.map(q => (
                    <figure key={q.id} className="dir-quote-card">
                      <blockquote className="dir-quote-text">{q.text}</blockquote>
                      <figcaption className="dir-quote-meta">
                        {typeSlug === "person"
                          ? q.source && <span className="dir-quote-source">{q.source}</span>
                          : q.author && <span className="dir-quote-source">{q.author}</span>}
                        <span className="dir-quote-saved">Saved by {q.saved_by.name}</span>
                        <a href={q.href} className="dir-community-read-more">Open →</a>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ── Related entries + footer (always visible) ── */}
      <div className="de-panel-inner de-related-section">

        <div className="dir-entry-related">
          <h3 className="dir-entry-related-heading">More {typeLabel}s</h3>
          {relatedEntries.length === 0 ? (
            <p className="dir-wiki-sidebar-empty">No related entries yet.</p>
          ) : (
            <div className="dir-entry-related-grid">
              {relatedEntries.map(e => {
                const eType = e.cultureDirectoryTypes?.nodes?.[0]?.slug ?? "";
                const eCover = e.featuredImage?.node?.sourceUrl || e.externalCoverUrl || null;
                const badge = RELATED_BADGE[eType] ?? { emoji: "✦", color: "#7a6f5c" };
                return (
                  <Link key={e.slug} href={`/directory/${e.slug}`} className="dir-entry-related-card">
                    <div className={`dir-entry-related-thumb dir-entry-related-thumb--${eType || "default"}`}>
                      {eCover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={eCover} alt="" className="dir-entry-related-img" />
                      ) : (
                        <span className="dir-entry-related-fallback" style={{ background: badge.color }}>{badge.emoji}</span>
                      )}
                    </div>
                    <span className="dir-entry-related-title">{e.title}</span>
                  </Link>
                );
              })}
            </div>
          )}
          <div style={{ marginTop: "12px" }}>
            <Link href={`/discover?type=${typeSlug}`} className="dir-wiki-see-all">
              See all {typeLabel}s →
            </Link>
          </div>
        </div>

        <p style={{ margin: "1.5rem 0 0", fontSize: "0.68rem", color: "#7a6f5c", lineHeight: 1.7 }}>
          © {new Date().getFullYear()} The Moveee. All Rights Reserved.
          <br />
          <Link href="/terms" style={{ color: "#7a6f5c" }}>Terms</Link>
          {" · "}
          <Link href="/privacy" style={{ color: "#7a6f5c" }}>Privacy</Link>
          {" · "}
          <Link href="/contact" style={{ color: "#7a6f5c" }}>Contact</Link>
        </p>

      </div>

    </div>
  );
}
