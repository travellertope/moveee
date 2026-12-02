"use client";

import { useState } from "react";
import Link from "next/link";
import EntryActionBar from "./EntryActionBar";
import SocialProofLine from "./SocialProofLine";
import DirectoryFollowButton from "./DirectoryFollowButton";
import BookMoodPace from "./BookMoodPace";
import StoopProximityBanner from "./StoopProximityBanner";
import ContentGate from "@/components/ContentGate";
import { sanitizeHtml } from "@/lib/sanitize";
import { decodeHtml } from "@/lib/decode-html";
import type { DirectoryEvent, PersonWork } from "@/lib/wp";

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
  castSlugs: Record<string, string>;
}

export default function DirectoryEntryContent({
  entry, typeSlug, typeLabel, img, coverAspect, creatorLine, quoteAuthorName,
  tagPills, infoboxFields, infobox, interests, works, personWorks,
  communityPosts, communitySummary, directoryQuotes, directoryEvents, relatedEntries,
  slug, quoteLinkRole, quoteLinkType, isLoggedIn, canView, accessLevel,
  websiteUrl, instagramHandle, twitterHandle, date, castSlugs,
}: DirectoryEntryContentProps) {

  const entryTitle = decodeHtml(entry.title ?? "").replace(/<[^>]*>/g, "");
  const excerpt = entry.excerpt ? decodeHtml(entry.excerpt.replace(/<[^>]*>/g, "").trim()) : "";
  const hasContent = !!(entry.content?.trim());
  const contentPlainText = entry.content
    ? decodeHtml(entry.content.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
    : "";
  const aboutText = contentPlainText || excerpt;

  const avgRating: number | null = communitySummary.average_rating ?? null;
  const reviewCount: number = communitySummary.total_posts ?? 0;

  const keyFacts = infoboxFields
    .filter(f => f.key !== "starring" && infobox[f.key])
    .slice(0, 10);

  const castList: string[] = (() => {
    const raw = infobox["starring"];
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean).slice(0, 12);
    } catch {}
    return raw.split(/[,;\n]/).map((s: string) => s.trim()).filter(Boolean).slice(0, 12);
  })();

  const [activeTab, setActiveTab] = useState<"overview" | "reviews" | "quotes" | "directory">("overview");
  const [aboutExpanded, setAboutExpanded] = useState(false);

  function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }

  const heroGradientClass = (() => {
    if (typeSlug === "film" || typeSlug === "tv-series") return "de-m-hero--film";
    if (typeSlug === "book") return "de-m-hero--book";
    if (typeSlug === "album") return "de-m-hero--album";
    if (typeSlug === "person") return "de-m-hero--person";
    return "de-m-hero--default";
  })();

  const showMonogram = typeSlug === "person" && !img;

  return (
    <div className="de-page">

      {/* ── MOBILE COMPACT LAYOUT (≤768px only, hidden on desktop via CSS) ── */}
      <div className={`de-m-hero ${heroGradientClass}`}>
        <div className="de-m-hero-inner">
          <div className="de-m-cover-row">
            <div className="de-m-cover-wrap">
              {showMonogram ? (
                <div className="de-m-monogram">
                  <span className="de-m-monogram-initials">{getInitials(entryTitle)}</span>
                </div>
              ) : img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt={entryTitle} className={`de-m-cover-img de-m-cover-img--${coverAspect}`} />
              ) : (
                <div className={`de-m-cover-placeholder de-m-cover-img--${coverAspect}`} />
              )}
              {avgRating !== null && avgRating > 0 && reviewCount > 0 && (
                <div className="de-m-rating-badge">
                  <span>★</span>
                  <span>{avgRating.toFixed(1)}</span>
                </div>
              )}
            </div>
            <div className="de-m-meta">
              <span className="de-m-type-eyebrow">{typeLabel}</span>
              <h1 className="de-m-title" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.title) }} />
              {creatorLine && <p className="de-m-creator">{creatorLine}</p>}
              {tagPills.length > 0 && (
                <div className="de-m-tag-pills">
                  {tagPills.map((p, i) => (
                    <span key={i} className="de-m-tag-pill">{p}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        {entry.databaseId && (
          <div className="de-m-action-wrap">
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

      {/* ── MOBILE TABS ── */}
      <div className="de-m-tabs-wrap">
        <nav className="de-m-tabs">
          <button
            type="button"
            className={`de-m-tab${activeTab === "overview" ? " de-m-tab--active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >Overview</button>
          {typeSlug === "person" ? (
            <button
              type="button"
              className={`de-m-tab${activeTab === "directory" ? " de-m-tab--active" : ""}`}
              onClick={() => setActiveTab("directory")}
            >
              In the Directory{personWorks.length > 0 ? ` (${personWorks.length})` : ""}
            </button>
          ) : (
            <button
              type="button"
              className={`de-m-tab${activeTab === "reviews" ? " de-m-tab--active" : ""}`}
              onClick={() => setActiveTab("reviews")}
            >
              Reviews{reviewCount > 0 ? ` (${reviewCount})` : ""}
            </button>
          )}
          <button
            type="button"
            className={`de-m-tab${activeTab === "quotes" ? " de-m-tab--active" : ""}`}
            onClick={() => setActiveTab("quotes")}
          >
            Quotes{directoryQuotes.length > 0 ? ` (${directoryQuotes.length})` : ""}
          </button>
        </nav>
      </div>

      {/* ── MOBILE PANELS ── */}
      <div className="de-m-panels">

        {activeTab === "overview" && (
          <div className="de-m-panel">
            {aboutText && (
              <div className="de-m-about">
                <span className="de-m-section-label">About</span>
                {!aboutExpanded ? (
                  <>
                    <p className="de-m-about-teaser">{aboutText}</p>
                    {hasContent && (
                      <button type="button" className="de-m-more-btn" onClick={() => setAboutExpanded(true)}>
                        More
                      </button>
                    )}
                  </>
                ) : (
                  canView ? (
                    <div className="de-m-body dir-single-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.content) }} />
                  ) : (
                    <ContentGate
                      accessLevel={accessLevel as "member-only" | "patron-only"}
                      isLoggedIn={isLoggedIn}
                      callbackUrl={`/directory/${slug}`}
                    />
                  )
                )}
              </div>
            )}
            {keyFacts.length > 0 && (
              <div className="de-m-facts-section">
                <span className="de-m-section-label">Details</span>
                <div className="de-m-facts-grid">
                  {keyFacts.map(({ label, key }) => (
                    <div key={key} className="de-m-fact">
                      <span className="de-m-fact-label">{label}</span>
                      <span className="de-m-fact-value">{infobox[key]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {castList.length > 0 && (
              <div className="de-m-cast-section">
                <span className="de-m-section-label">Cast</span>
                <div className="de-m-chip-row">
                  {castList.map((name: string, i: number) => (
                    castSlugs[name]
                      ? <Link key={i} href={`/directory/${castSlugs[name]}`} className="de-m-chip de-m-chip--link">{name}</Link>
                      : <span key={i} className="de-m-chip">{name}</span>
                  ))}
                </div>
              </div>
            )}
            {communityPosts.length > 0 ? (
              <div className="de-m-featured-review-section">
                <div className="de-m-section-header">
                  <span className="de-m-section-label">Community Takes</span>
                  {reviewCount > 1 && (
                    <button type="button" onClick={() => setActiveTab("reviews")} className="de-m-see-all-btn">
                      See all {reviewCount} →
                    </button>
                  )}
                </div>
                <div className="de-m-review-card">
                  <div className="de-m-review-author-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={communityPosts[0].author.avatar} alt="" className="de-m-review-avatar" />
                    <div className="de-m-review-author-info">
                      <span className="de-m-review-author">{communityPosts[0].author.name}</span>
                      {communityPosts[0].star_rating && (
                        <span className="de-m-review-stars">{"★".repeat(communityPosts[0].star_rating)}</span>
                      )}
                    </div>
                  </div>
                  <p className="de-m-review-text">{communityPosts[0].content}</p>
                </div>
              </div>
            ) : (
              <div className="de-m-be-first">
                <span className="de-m-section-label">Community Takes</span>
                <p className="de-m-empty-text">No reviews yet. Be the first.</p>
              </div>
            )}
            {interests.length > 0 && (
              <div className="de-m-topics">
                {interests.map((t: any) => (
                  <Link key={t.slug} href={`/discover?interest=${t.slug}`} className="de-m-topic-pill">
                    {t.name}
                  </Link>
                ))}
              </div>
            )}
            {(websiteUrl || instagramHandle || twitterHandle) && (
              <div className="de-m-ext-links">
                {websiteUrl && (
                  <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="de-m-ext-link">
                    {websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗
                  </a>
                )}
                {instagramHandle && (
                  <a href={`https://instagram.com/${instagramHandle.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="de-m-ext-link">
                    @{instagramHandle.replace(/^@/, "")} ↗
                  </a>
                )}
                {twitterHandle && (
                  <a href={`https://x.com/${twitterHandle.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer" className="de-m-ext-link">
                    @{twitterHandle.replace(/^@/, "")} ↗
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "reviews" && typeSlug !== "person" && (
          <div className="de-m-panel">
            {communityPosts.length > 0 ? (
              <>
                {avgRating !== null && avgRating > 0 && (
                  <div className="de-m-rating-summary">
                    <span className="de-m-rating-stars-lg">{"★".repeat(Math.round(avgRating))}</span>
                    <span className="de-m-rating-num-lg">{avgRating.toFixed(1)}</span>
                    <span className="de-m-rating-count">({reviewCount} {reviewCount === 1 ? "review" : "reviews"})</span>
                  </div>
                )}
                <div className="de-m-reviews-list">
                  {communityPosts.map(post => (
                    <div key={post.id} className="de-m-review-card">
                      <div className="de-m-review-author-row">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={post.author.avatar} alt="" className="de-m-review-avatar" />
                        <div className="de-m-review-author-info">
                          <div className="de-m-review-author-name-row">
                            <span className="de-m-review-author">{post.author.name}</span>
                            {post.author.tier === "patron" && <span className="de-pro-badge">PRO</span>}
                          </div>
                          {post.star_rating && (
                            <span className="de-m-review-stars">{"★".repeat(post.star_rating)}</span>
                          )}
                        </div>
                      </div>
                      <p className="de-m-review-text">{post.content}</p>
                      {post.slug && (
                        <a href={`/community/${post.slug}`} className="de-m-review-link">Read full post →</a>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="de-m-empty-panel">
                <p className="de-m-empty-text">No reviews yet. Be the first to review.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "directory" && typeSlug === "person" && (
          <div className="de-m-panel">
            {personWorks.length > 0 ? (
              <div className="de-m-works-list">
                {personWorks.map(w => (
                  <Link key={w.id} href={`/directory/${w.slug}`} className="de-m-work-card">
                    <div className="de-m-work-cover">
                      {w.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={w.thumbnail} alt="" loading="lazy" className="de-m-work-img" />
                      ) : (
                        <div className="de-m-work-placeholder" />
                      )}
                    </div>
                    <div className="de-m-work-info">
                      <span className="de-m-work-title">{w.title}</span>
                      {w.year && <span className="de-m-work-year">{w.year}</span>}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="de-m-empty-panel">
                <p className="de-m-empty-text">No directory entries found for this person yet.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "quotes" && (
          <div className="de-m-panel">
            {directoryQuotes.length > 0 ? (
              <div className="de-m-quotes-list">
                {directoryQuotes.map(q => (
                  <figure key={q.id} className="de-m-quote-card">
                    <blockquote className="de-m-quote-text">{q.text}</blockquote>
                    <figcaption className="de-m-quote-meta">
                      {typeSlug === "person"
                        ? q.source && <span className="de-m-quote-source">{q.source}</span>
                        : q.author && <span className="de-m-quote-source">{q.author}</span>
                      }
                      <span className="de-m-quote-saved">Saved by {q.saved_by.name}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="de-m-empty-panel">
                <p className="de-m-empty-text">No quotes saved yet.</p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── DESKTOP LAYOUT (≥769px only, hidden on mobile via CSS) ── */}

      {/* Back link */}
      <div className="de-topbar">
        <Link href="/discover" className="de-back">← Discover</Link>
      </div>

      {/* 3-column grid */}
      <div className="de-grid">

        {/* ── LEFT COLUMN: Related sidebar ── */}
        <aside className="de-sidebar">
          <div className="de-related-panel">
            <h3 className="de-related-heading">Related {typeLabel}s</h3>
            {relatedEntries.length === 0 ? (
              <div className="de-related-empty">No related entries yet.</div>
            ) : (
              <div className="de-related-list">
                {relatedEntries.map(e => {
                  const eCover = e.featuredImage?.node?.sourceUrl || e.externalCoverUrl || null;
                  return (
                    <Link key={e.slug} href={`/directory/${e.slug}`} className="de-related-item">
                      <div className="de-related-thumb">
                        {eCover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={eCover} alt="" loading="lazy" />
                        )}
                      </div>
                      <span className="de-related-title">{e.title}</span>
                    </Link>
                  );
                })}
              </div>
            )}
            <div className="de-related-footer">
              <Link href={`/discover?type=${typeSlug}`} className="de-see-all">
                See all {typeLabel}s →
              </Link>
            </div>
          </div>

          <div className="de-wiki-cta">
            <span className="de-wiki-label">★ Community Wiki</span>
            <p className="de-wiki-desc">Know more? Help improve this entry.</p>
            <Link href={`/directory/submit?improve=${slug}`} className="de-wiki-btn">
              Improve →
            </Link>
          </div>
        </aside>

        {/* ── CENTER COLUMN: Article ── */}
        <main className="de-article">
          <span className="de-type-eyebrow">{typeLabel}</span>
          <h1 className="de-title" dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.title) }} />

          {excerpt && <p className="de-lead">{excerpt}</p>}

          {date && (
            <div className="de-added-date">Added to directory {date}</div>
          )}

          <hr className="de-rule" />

          {/* Action bar */}
          {entry.databaseId && (
            <div className="de-action-row">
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

          {/* Body content */}
          {hasContent ? (
            canView ? (
              <div
                className="de-body dir-single-body"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(entry.content) }}
              />
            ) : (
              <div className="de-body">
                <ContentGate
                  accessLevel={accessLevel as "member-only" | "patron-only"}
                  isLoggedIn={isLoggedIn}
                  callbackUrl={`/directory/${slug}`}
                />
              </div>
            )
          ) : (
            <div className="de-body">
              <p className="de-empty-body-text">
                Full article coming soon. Know this subject? Help us build it.
              </p>
            </div>
          )}

          {/* Cast strip — film / tv-series */}
          {castList.length > 0 && (
            <div className="de-cast-section">
              <span className="de-section-mono">Cast</span>
              <div className="de-chip-strip">
                {castList.map((name: string, i: number) => (
                  castSlugs[name]
                    ? <Link key={i} href={`/directory/${castSlugs[name]}`} className="de-chip de-chip--link">{name}</Link>
                    : <span key={i} className="de-chip">{name}</span>
                ))}
              </div>
            </div>
          )}

          {/* Topics */}
          {interests.length > 0 && (
            <div className="de-topics-section">
              <span className="de-section-mono">Topics</span>
              <div className="de-topic-pills">
                {interests.map((t: any) => (
                  <Link key={t.slug} href={`/discover?interest=${t.slug}`} className="de-topic-pill">
                    {t.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Selected Works — person type (CMS works) */}
          {typeSlug === "person" && works.length > 0 && (
            <div className="de-works-section">
              <h2 className="de-h2">Selected Works</h2>
              <div className="de-works-grid">
                {works.map((w, i) => (
                  <div key={i} className="de-work-card">
                    <div className="de-work-cover">
                      {w.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={w.imageUrl} alt={w.title} loading="lazy" />
                      ) : (
                        <div className="de-work-placeholder" />
                      )}
                    </div>
                    <span className="de-work-title">{w.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* In the Directory — person type */}
          {typeSlug === "person" && personWorks.length > 0 && (
            <div className="de-works-section">
              <h2 className="de-h2">In the Directory</h2>
              <div className="dir-person-works-grid">
                {personWorks.map(w => (
                  <Link key={w.id} href={`/directory/${w.slug}`} className="dir-person-work-card">
                    <div className="dir-person-work-cover">
                      {w.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={w.thumbnail} alt="" loading="lazy" className="dir-person-work-img" />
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
          )}

          {/* Stoop proximity — place type */}
          {typeSlug === "place" && entry.databaseId && (
            <StoopProximityBanner directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
          )}

          {/* Book mood/pace */}
          {typeSlug === "book" && entry.databaseId && (
            <BookMoodPace directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
          )}

          {/* Community Reviews & Takes */}
          {communityPosts.length > 0 && (
            <div className="de-reviews-section">
              <div className="de-reviews-heading">
                <h2 className="de-h2">Community Reviews &amp; Takes</h2>
                {avgRating !== null && avgRating > 0 && reviewCount > 0 && (
                  <div className="de-rating-row">
                    <span className="de-rating-stars">{"★".repeat(Math.round(avgRating))}</span>
                    <span className="de-rating-num">{avgRating.toFixed(1)}</span>
                    <span className="de-rating-count">({reviewCount} {reviewCount === 1 ? "review" : "reviews"})</span>
                  </div>
                )}
              </div>
              <div className="de-review-cards">
                {communityPosts.map(post => (
                  <div key={post.id} className="de-review-card">
                    <div className="de-review-card-header">
                      <div className="de-review-author-row">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={post.author.avatar} alt="" className="de-review-avatar" />
                        <div className="de-review-author-info">
                          <div className="de-review-author-name-row">
                            <span className="de-review-author-name">{post.author.name}</span>
                            {post.author.tier === "patron" && (
                              <span className="de-pro-badge">PRO</span>
                            )}
                          </div>
                          <span className="de-review-date">
                            {new Date(post.created_at).toLocaleDateString("en-GB", {
                              day: "numeric", month: "short", year: "numeric",
                            })}
                          </span>
                        </div>
                      </div>
                      {post.star_rating && (
                        <span className="de-review-stars">{"★".repeat(post.star_rating)}</span>
                      )}
                    </div>
                    <p className="de-review-text">{post.content}</p>
                    <div className="de-review-footer">
                      {Object.keys(post.reactions ?? {}).length > 0 && (
                        <div className="de-review-reactions">
                          {Object.entries(post.reactions).map(([emoji, count]) =>
                            (count as number) > 0 ? (
                              <span key={emoji} className="de-review-reaction">
                                {emoji} {count as number}
                              </span>
                            ) : null
                          )}
                        </div>
                      )}
                      {post.slug && (
                        <a href={`/community/${post.slug}`} className="de-review-link">
                          Read full post →
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upcoming Events */}
          {directoryEvents.length > 0 && (
            <div className="de-events-section">
              <h2 className="de-h2">Upcoming Events</h2>
              <div className="de-events-list">
                {directoryEvents.map(ev => {
                  const evDate = ev.event_date
                    ? new Date(ev.event_date).toLocaleDateString("en-GB", {
                        weekday: "short", day: "numeric", month: "short", year: "numeric",
                      }).toUpperCase()
                    : null;
                  return (
                    <Link key={ev.id} href={ev.href} className="de-event-card">
                      {ev.image && (
                        <div className="de-event-img-wrap">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={ev.image} alt={ev.title} loading="lazy" />
                        </div>
                      )}
                      <div className="de-event-info">
                        <span className="de-event-badge">HAPPENING</span>
                        {evDate && <div className="de-event-date">{evDate}</div>}
                        <h3 className="de-event-title">{ev.title}</h3>
                        {(ev.location || ev.city) && (
                          <span className="de-event-loc">
                            {[ev.location, ev.city].filter(Boolean).join(" · ")}
                            {ev.admission ? ` · ${ev.admission}` : ""}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Social proof + follow pill */}
          {entry.databaseId && (
            <div className="de-social-row">
              <SocialProofLine directoryId={entry.databaseId} isLoggedIn={isLoggedIn} />
              {!["person", "movement", "artwork", "genre", "concept", "fashion"].includes(typeSlug) && (
                <DirectoryFollowButton
                  directoryId={entry.databaseId}
                  entryType={typeSlug}
                  isLoggedIn={isLoggedIn}
                />
              )}
            </div>
          )}

          {/* Lines & Quotes */}
          {directoryQuotes.length > 0 && (
            <div className="de-quotes-section">
              <h2 className="de-h2">Lines &amp; Quotes</h2>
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
            </div>
          )}

          {/* External links */}
          {(websiteUrl || instagramHandle || twitterHandle) && (
            <div className="de-ext-links">
              {websiteUrl && (
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="de-ext-link"
                >
                  {websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗
                </a>
              )}
              {instagramHandle && (
                <a
                  href={`https://instagram.com/${instagramHandle.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="de-ext-link"
                >
                  @{instagramHandle.replace(/^@/, "")} ↗
                </a>
              )}
              {twitterHandle && (
                <a
                  href={`https://x.com/${twitterHandle.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="de-ext-link"
                >
                  @{twitterHandle.replace(/^@/, "")} ↗
                </a>
              )}
            </div>
          )}
        </main>

        {/* ── RIGHT COLUMN: Infobox ── */}
        <aside className="de-infobox-col">
          <div className="de-infobox-card">
            {img && (
              <div className="de-infobox-image">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt={entryTitle} />
              </div>
            )}
            <div className="de-nameplate">{entryTitle}</div>
            <div className="de-facts-table">
              <div className="de-fact-row">
                <span className="de-fact-key">Type</span>
                <span className="de-fact-val">{typeLabel}</span>
              </div>
              {date && (
                <div className="de-fact-row">
                  <span className="de-fact-key">Added</span>
                  <span className="de-fact-val">{date}</span>
                </div>
              )}
              {keyFacts.length > 0 && <div className="de-fact-divider" />}
              {keyFacts.map(({ label, key }) => (
                <div key={key} className="de-fact-row">
                  <span className="de-fact-key">{label}</span>
                  <span className="de-fact-val">{infobox[key]}</span>
                </div>
              ))}
              {websiteUrl && (
                <>
                  <div className="de-fact-divider" />
                  <div className="de-fact-row">
                    <span className="de-fact-key">Website</span>
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="de-fact-link"
                    >
                      {websiteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
}
