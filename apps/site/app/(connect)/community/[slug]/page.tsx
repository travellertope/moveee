import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getCommunityPostBySlug, getAllCommunitySlugs, getPostComments } from "@/lib/community-wordpress";
import CommunityPostClient from "./CommunityPostClient";
import EventPostClient from "@/components/pulse/EventPostClient";
import "@/app/pulse-layout.css";

// Fully dynamic, not ISR — every fetch this page depends on
// (getCommunityPostBySlug/getPostComments in community-wordpress.ts) uses
// cache: "no-store" so reactions/comments/poll votes are always fresh.
// `export const revalidate` previously coexisted with those no-store
// fetches, which Next.js treats as a genuine conflict ("Page changed from
// static to dynamic at runtime") and throws a hard 500 for instead of
// picking one — see https://nextjs.org/docs/messages/app-static-to-dynamic-error.
export const dynamic = "force-dynamic";
export const dynamicParams = true;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://themoveee.com";

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getCommunityPostBySlug(slug);
  if (!post) return { title: "Post not found" };

  const rawText = decodeEntities(post.content.rendered.replace(/<[^>]+>/g, "").trim());
  const title   = rawText.slice(0, 80) + (rawText.length > 80 ? "…" : "");
  const description = rawText.slice(0, 155);
  const author  = post.meta.community_author_name ?? "Community Member";
  const tag     = post.meta.community_tag ?? "";
  const image   = post.meta.community_image_url || `${SITE_URL}/og-fallback.png`;
  const url     = `${SITE_URL}/community/${post.slug}`;
  return {
    title,
    description,
    authors: [{ name: author }],
    keywords: [tag].filter(Boolean),
    openGraph: {
      title, description, url, siteName: "Moveee",
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      type: "article",
      publishedTime: post.date,
      modifiedTime: post.modified,
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    alternates: { canonical: url },
    robots: { index: true, follow: true },
  };
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

export default async function CommunityPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, session] = await Promise.all([
    getCommunityPostBySlug(slug),
    getServerSession(authOptions).catch(() => null),
  ]);
  if (!post) notFound();
  const comments = await getPostComments(post.id);
  const loggedIn = !!session?.user;

  const rawText  = decodeEntities(post.content.rendered.replace(/<[^>]+>/g, "").trim());
  const author   = post.meta.community_author_name ?? "Community Member";
  const authorUsername = (post.meta.community_author_username as string | undefined) ?? "";
  const authorAvatarUrl = (post.meta.community_author_avatar as string | undefined) ?? "";
  const tag      = post.meta.community_tag ?? "";
  const image    = post.meta.community_image_url ?? null;
  const initials = author.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const url      = `${SITE_URL}/community/${post.slug}`;

  // Template meta
  const m = post.meta;
  // Use community_event_meta as the primary event detector; fall back to
  // _template_type, then to the presence of _event_date — any of these is
  // sufficient to use the event layout instead of the generic post view.
  const isEventPost   = post.community_event_meta != null || m._template_type === "event" || !!m._event_date;
  const templateType  = isEventPost ? "event" : (m._template_type || "post");
  const starRating    = m._star_rating ? Number(m._star_rating) : undefined;
  const locationName  = m._location_name || undefined;
  const pollOptions   = m._poll_options ? (typeof m._poll_options === "string" ? JSON.parse(m._poll_options) : m._poll_options) : undefined;
  const pollExpiresAt = m._poll_expires_at || undefined;
  const galleryImages = m._gallery_images ? (typeof m._gallery_images === "string" ? JSON.parse(m._gallery_images) : m._gallery_images) : undefined;
  // A YouTube URL typed directly into a post's body (as opposed to going
  // through the Pro-only inline link-preview UI, which separately saves
  // _video_url) never populates that meta field — WordPress's own oEmbed
  // auto-embed expands the bare URL into an <iframe> within content.rendered
  // instead, which rawText above then strips entirely, with nothing left
  // for EventPostClient's video-embed rendering to find. Recovered from
  // that auto-embedded iframe here instead (same fix as unified-feed.ts's
  // getCommunityPosts(), used by the feed/modal view of the same post).
  const ytEmbedMatch  = post.content.rendered.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/);
  const videoUrl      = m._video_url || (ytEmbedMatch ? `https://www.youtube.com/watch?v=${ytEmbedMatch[1]}` : undefined);
  const itineraryStops = m._itinerary_stops ? (typeof m._itinerary_stops === "string" ? JSON.parse(m._itinerary_stops) : m._itinerary_stops) : undefined;
  const foodDishName  = m._food_dish_name || undefined;
  const foodRatingTaste = m._food_rating_taste ? Number(m._food_rating_taste) : undefined;
  const foodRatingValue = m._food_rating_value ? Number(m._food_rating_value) : undefined;
  const foodRatingVibe  = m._food_rating_vibe  ? Number(m._food_rating_vibe)  : undefined;

  // Book review
  const bookTitle      = m._book_title || undefined;
  const bookAuthor     = m._book_author || undefined;
  const bookOverallRating   = m._book_overall_rating ? Number(m._book_overall_rating) : undefined;
  const bookRatingWriting   = m._book_rating_writing ? Number(m._book_rating_writing) : undefined;
  const bookRatingStory     = m._book_rating_story ? Number(m._book_rating_story) : undefined;
  const bookRatingCharacters = m._book_rating_characters ? Number(m._book_rating_characters) : undefined;
  const bookRatingPacing    = m._book_rating_pacing ? Number(m._book_rating_pacing) : undefined;
  const bookFavQuote   = m._book_fav_quote || undefined;
  const bookGenres     = m._book_genres ? (typeof m._book_genres === "string" ? JSON.parse(m._book_genres) : m._book_genres) as string[] : undefined;
  const bookCoverUrl   = m._book_cover_url || undefined;

  // Music review
  const musicTitle     = m._music_title || undefined;
  const musicArtist    = m._music_artist || undefined;
  const musicOverallRating   = m._music_overall_rating ? Number(m._music_overall_rating) : undefined;
  const musicRatingProduction = m._music_rating_production ? Number(m._music_rating_production) : undefined;
  const musicRatingLyrics    = m._music_rating_lyrics ? Number(m._music_rating_lyrics) : undefined;
  const musicRatingReplay    = m._music_rating_replay ? Number(m._music_rating_replay) : undefined;
  const musicRatingVibe      = m._music_rating_vibe ? Number(m._music_rating_vibe) : undefined;
  const musicFavLyric  = m._music_fav_lyric || undefined;
  const musicGenres    = m._music_genres ? (typeof m._music_genres === "string" ? JSON.parse(m._music_genres) : m._music_genres) as string[] : undefined;
  const musicCoverUrl  = m._music_cover_url || undefined;
  const musicPreviewUrl = m._music_preview_url || undefined;

  // Film review
  const filmTitle      = m._film_title || undefined;
  const filmDirector   = m._film_director || undefined;
  const filmOverallRating    = m._film_overall_rating ? Number(m._film_overall_rating) : undefined;
  const filmRatingStory      = m._film_rating_story ? Number(m._film_rating_story) : undefined;
  const filmRatingActing     = m._film_rating_acting ? Number(m._film_rating_acting) : undefined;
  const filmRatingVisuals    = m._film_rating_visuals ? Number(m._film_rating_visuals) : undefined;
  const filmRatingPacing     = m._film_rating_pacing ? Number(m._film_rating_pacing) : undefined;
  const filmFavLine    = m._film_fav_line || undefined;
  const filmGenres     = m._film_genres ? (typeof m._film_genres === "string" ? JSON.parse(m._film_genres) : m._film_genres) as string[] : undefined;
  const filmCoverUrl   = m._film_cover_url || undefined;

  // Event template fields
  const eventDate     = m._event_date || undefined;
  const eventEndDate  = m._event_end_date || undefined;
  const eventVenue    = m._event_venue || undefined;
  const eventCity     = m._event_city || undefined;
  const eventVenueAddress = m._event_address || undefined;
  const eventAdmission    = m._event_admission || undefined;
  const eventTicketUrl    = m._event_ticket_url || undefined;
  const cem = post.community_event_meta;
  const rsvpEnabled    = cem?.rsvp_enabled ?? false;
  const rsvpCount      = cem?.rsvp_count ?? 0;
  const rsvpCapacity   = (cem as any)?.rsvp_capacity != null ? Number((cem as any).rsvp_capacity) : undefined;
  const organiserName  = cem?.organiser_name || null;
  const organiserUsername = cem?.organiser_slug || null;
  const isOwn = !!session?.user && (session.user as any)?.username === (organiserUsername || authorUsername);
  const eventReactions = {
    love: Number(m.reaction_love ?? 0),
    fire: Number(m.reaction_fire ?? 0),
    clap: Number(m.reaction_clap ?? 0),
  };

  const linkedDirectorySlug = m._linked_directory_slug || undefined;
  const sourceUrl    = m.community_link_url || undefined;
  const source       = sourceUrl ? (() => { try { return new URL(sourceUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })() : undefined;
  const ogTitle      = m.community_og_title || undefined;
  const ogDescription = m.community_og_description || undefined;
  const ogImage      = m.community_og_image || undefined;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SocialMediaPosting",
    url,
    headline: rawText.slice(0, 110),
    articleBody: rawText,
    datePublished: post.date,
    dateModified: post.modified,
    author: { "@type": "Person", name: author },
    publisher: {
      "@type": "Organization",
      name: "Moveee",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: "https://mltvzlykp9yb.i.optimole.com/cb:k_0z.862/w:920/h:144/q:mauto/f:best/https://cms.themoveee.com/wp-content/uploads/2024/04/logo-1-e1713978527703.png",
      },
    },
    ...(image ? { image: { "@type": "ImageObject", url: image } } : {}),
    keywords: [tag].filter(Boolean).join(", "),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div>
        {/* Same 2-column track as /feed (.pulse-layout--feed: timeline +
            right rail, no separate content-type sidebar) — this page is an
            extension of the feed, not a distinct section with its own nav. */}
        <div className="pulse-layout pulse-layout--feed">

          {/* ── Main post ── */}
          <main className="pulse-timeline">
          <div className="pulse-timeline-inner">
            {/* Post card — event template gets its own full layout */}
            {templateType === "event" ? (
              <EventPostClient
                eventTitle={decodeEntities(post.title.rendered)}
                bodyText={rawText}
                image={image}
                eventDate={eventDate}
                endDate={eventEndDate}
                location={eventVenue}
                city={eventCity}
                venueAddress={eventVenueAddress}
                admission={eventAdmission}
                ticketUrl={eventTicketUrl}
                rsvpCapacity={rsvpCapacity}
                authorName={organiserName || author}
                authorAvatar={authorAvatarUrl || undefined}
                authorUsername={organiserUsername || authorUsername || undefined}
                wpId={String(post.id)}
                slug={post.slug}
                initialComments={comments}
                rsvpEnabled={rsvpEnabled}
                rsvpCount={rsvpCount}
                isOwn={isOwn}
                initialReactions={eventReactions}
              />
            ) : (
            <article style={{
              background: "var(--paper, #fff)",
              border: "1px solid var(--rule, rgba(20,17,13,0.09))",
              borderRadius: "12px",
              boxShadow: "0 1px 4px rgba(20,17,13,0.06)",
              padding: "1.25rem 1.5rem",
              margin: "0.85rem 1rem 1rem",
            }}>
              {/* Author header — avatar left-aligned, content alongside */}
              <div style={{ display: "flex", gap: "0.75rem", marginBottom: "0.75rem" }}>
                {authorUsername ? (
                  <Link href={`/${authorUsername}`} style={{ flexShrink: 0, textDecoration: "none" }}>
                    {authorAvatarUrl ? (
                      <img
                        src={authorAvatarUrl}
                        alt={author}
                        style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover", display: "block" }}
                      />
                    ) : (
                      <div style={{
                        width: "40px", height: "40px", borderRadius: "50%",
                        background: "#edf7ed", border: "1px solid #c8e6c9",
                        color: "#2e7d32", fontSize: "0.68rem", fontWeight: 700,
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        {initials}
                      </div>
                    )}
                  </Link>
                ) : (
                  authorAvatarUrl ? (
                    <img
                      src={authorAvatarUrl}
                      alt={author}
                      style={{ width: "40px", height: "40px", borderRadius: "50%", objectFit: "cover", display: "block", flexShrink: 0 }}
                    />
                  ) : (
                    <div style={{
                      width: "40px", height: "40px", borderRadius: "50%",
                      background: "#edf7ed", border: "1px solid #c8e6c9",
                      color: "#2e7d32", fontSize: "0.68rem", fontWeight: 700,
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                      {initials}
                    </div>
                  )
                )}
                <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
                    {authorUsername ? (
                      <Link href={`/${authorUsername}`} style={{ color: "#14110d", fontSize: "0.88rem", fontWeight: 700, textDecoration: "none" }}>
                        {author}
                      </Link>
                    ) : (
                      <span style={{ color: "#14110d", fontSize: "0.88rem", fontWeight: 700 }}>{author}</span>
                    )}
                    {authorUsername && (
                      <Link href={`/${authorUsername}`} style={{ color: "#7a6f5c", fontSize: "0.7rem", textDecoration: "none" }}>
                        @{authorUsername}
                      </Link>
                    )}
                    <span style={{ color: "#7a6f5c", fontSize: "0.72rem" }}>{formatDate(post.date)}</span>
                  </div>
                  {tag && (
                    <Link
                      href={`/feed?tag=${encodeURIComponent(tag)}`}
                      style={{
                        marginLeft: "auto",
                        background: "rgba(46,125,50,0.08)", color: "#2e7d32",
                        fontSize: "0.68rem", fontWeight: 600,
                        padding: "0.2rem 0.6rem",
                        borderRadius: "9999px",
                        border: "1px solid rgba(46,125,50,0.18)",
                        textDecoration: "none",
                      }}
                    >
                      {tag}
                    </Link>
                  )}
                </div>
              </div>

              {/* Single featured image — only when there's no gallery (gallery is rendered by CommunityPostClient) */}
              {image && !galleryImages?.length && (
                <div style={{ marginBottom: "0.75rem", borderRadius: "var(--radius-xl, 12px)", overflow: "hidden" }}>
                  <img
                    src={image}
                    alt={author}
                    style={{ width: "100%", display: "block", maxHeight: "420px", objectFit: "cover" }}
                  />
                </div>
              )}

              <CommunityPostClient
                text={rawText}
                wpId={String(post.id)}
                postId={post.id}
                authorId={post.meta.community_author_id ? Number(post.meta.community_author_id) : undefined}
                initialReactions={{
                  love: Number(post.meta.reaction_love ?? 0),
                  fire: Number(post.meta.reaction_fire ?? 0),
                  clap: Number(post.meta.reaction_clap ?? 0),
                }}
                shareUrl={url}
                initialComments={comments}
                templateType={templateType}
                starRating={starRating}
                locationName={locationName}
                pollOptions={pollOptions}
                pollExpiresAt={pollExpiresAt}
                galleryImages={galleryImages}
                videoUrl={videoUrl}
                itineraryStops={itineraryStops}
                foodDishName={foodDishName}
                foodRatingTaste={foodRatingTaste}
                foodRatingValue={foodRatingValue}
                foodRatingVibe={foodRatingVibe}
                bookTitle={bookTitle}
                bookAuthor={bookAuthor}
                bookOverallRating={bookOverallRating}
                bookRatingWriting={bookRatingWriting}
                bookRatingStory={bookRatingStory}
                bookRatingCharacters={bookRatingCharacters}
                bookRatingPacing={bookRatingPacing}
                bookFavQuote={bookFavQuote}
                bookGenres={bookGenres}
                bookCoverUrl={bookCoverUrl}
                musicTitle={musicTitle}
                musicArtist={musicArtist}
                musicOverallRating={musicOverallRating}
                musicRatingProduction={musicRatingProduction}
                musicRatingLyrics={musicRatingLyrics}
                musicRatingReplay={musicRatingReplay}
                musicRatingVibe={musicRatingVibe}
                musicFavLyric={musicFavLyric}
                musicGenres={musicGenres}
                musicCoverUrl={musicCoverUrl}
                musicPreviewUrl={musicPreviewUrl}
                filmTitle={filmTitle}
                filmDirector={filmDirector}
                filmOverallRating={filmOverallRating}
                filmRatingStory={filmRatingStory}
                filmRatingActing={filmRatingActing}
                filmRatingVisuals={filmRatingVisuals}
                filmRatingPacing={filmRatingPacing}
                filmFavLine={filmFavLine}
                filmGenres={filmGenres}
                filmCoverUrl={filmCoverUrl}
                linkedDirectorySlug={linkedDirectorySlug}
                sourceUrl={sourceUrl}
                source={source}
                ogTitle={ogTitle}
                ogDescription={ogDescription}
                ogImage={ogImage}
              />
            </article>
            )}
          </div>
          </main>

          {/* ── Right sidebar ── */}
          <aside className="pulse-sidebar-right">
            <div style={{ padding: "1.25rem 1rem" }}>
              <div style={{ background: "var(--paper, #fff)", border: "1px solid var(--rule, rgba(20,17,13,0.09))", borderRadius: "12px", padding: "0.85rem", boxShadow: "0 1px 3px rgba(20,17,13,0.05)" }}>
                <p style={{
                  color: "var(--mute, #7a6f5c)", fontSize: "0.6rem", fontWeight: 700,
                  letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.45rem",
                }}>
                  About Moveee
                </p>
                <p style={{ color: "var(--ink-soft, #3a342b)", fontSize: "0.78rem", lineHeight: 1.55, margin: "0 0 0.85rem" }}>
                  Village square for culture loving creatives, entrepreneurs, professionals.
                </p>
                {loggedIn ? (
                  <Link href="/member" style={{
                    display: "block", background: "var(--ochre, #7a241c)", color: "#fff",
                    textAlign: "center", padding: "0.5rem 0.75rem",
                    fontSize: "0.78rem", fontWeight: 600,
                    borderRadius: "8px", textDecoration: "none",
                  }}>
                    Member Dashboard →
                  </Link>
                ) : (
                  <Link href="/register" style={{
                    display: "block", background: "var(--ochre, #7a241c)", color: "#fff",
                    textAlign: "center", padding: "0.5rem 0.75rem",
                    fontSize: "0.78rem", fontWeight: 600,
                    borderRadius: "8px", textDecoration: "none",
                  }}>
                    Join Moveee →
                  </Link>
                )}
              </div>

              <p style={{ margin: "1rem 0 0", fontSize: "0.68rem", color: "#7a6f5c", lineHeight: 1.7 }}>
                © {new Date().getFullYear()} The Moveee. All Rights Reserved.
                <br />
                <Link href="/terms" style={{ color: "#7a6f5c" }}>Terms</Link>
                {" · "}
                <Link href="/privacy" style={{ color: "#7a6f5c" }}>Privacy</Link>
                {" · "}
                <Link href="/contact" style={{ color: "#7a6f5c" }}>Contact</Link>
              </p>
            </div>
          </aside>

        </div>
      </div>
    </>
  );
}
