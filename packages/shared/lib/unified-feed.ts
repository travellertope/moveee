import {
  getEventsForFeed,
  getWPQuotes,
} from "./wp";
import { getPulseStories } from "./pulse-wordpress";
import { decodeHtml } from "@/lib/decode-html";

export type FeedItemType = "pulse" | "editorial" | "happening" | "directory" | "quote" | "community";

export interface FeedItem {
  id: string;
  type: FeedItemType;
  title: string;
  slug: string;
  date: string;
  excerpt?: string;
  image?: string;
  href: string;
  // pulse-specific
  arm?: string;
  region?: string;
  source?: string;
  sourceUrl?: string;
  body?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  // happening-specific
  eventDate?: string;
  endDate?: string;
  openingHours?: string;
  location?: string;
  city?: string;
  venueAddress?: string;
  admission?: string;
  eventCategory?: string;
  organiserName?: string;
  organiserSlug?: string;
  isFeatured?: boolean;
  isLiterati?: boolean;
  organiserDirectoryId?: number;
  // directory-specific
  entryType?: string;
  // quote-specific
  quoteSource?: string;
  quoteAuthor?: string;
  quoteSharingReason?: string;
  quoteType?: string;
  // editorial-specific
  category?: string;
  // community-specific
  communityAuthor?: string;
  communityAuthorUsername?: string;
  communityAuthorAvatar?: string;
  communityAuthorId?: number;
  communityTag?: string;
  communityTier?: string;
  commentCount?: number;
  /** Hub linkage (docs/hubs-plan.md §4.5/§10). Regular (non-official) Hub
   * posts are still excluded from the default getCommunityPosts() feed
   * server-side, so hubId there only ever appears on official-Hub posts
   * (§10.2) — that's also true of posts fetched as For You Hub candidates
   * via getHubCandidatePosts(), which can be either. hubName/hubSlug/
   * hubIsOfficial come from the resolved community_hub_meta REST field. */
  hubId?: number;
  hubName?: string;
  hubSlug?: string;
  hubIsOfficial?: boolean;
  // template fields (community posts)
  templateType?: string;
  linkedDirectoryId?: number;
  linkedDirectorySlug?: string;
  starRating?: number;
  locationName?: string;
  pollOptions?: { text: string; votes: number }[];
  pollExpiresAt?: string;
  galleryImages?: string[];
  videoUrl?: string;
  itineraryStops?: { name: string; lat: number; lng: number; note: string; image_url: string }[];
  showcaseTitle?: string;
  itineraryTitle?: string;
  foodDishName?: string;
  foodRatingTaste?: number;
  foodRatingValue?: number;
  foodRatingVibe?: number;
  // book review template (community posts)
  bookTitle?: string;
  bookAuthor?: string;
  bookStatus?: string;
  bookOverallRating?: number;
  bookRatingWriting?: number;
  bookRatingStory?: number;
  bookRatingCharacters?: number;
  bookRatingPacing?: number;
  bookFavQuote?: string;
  bookRecommend?: boolean;
  bookGenres?: string[];
  // music review template (community posts)
  musicTitle?: string;
  musicArtist?: string;
  musicOverallRating?: number;
  musicRatingProduction?: number;
  musicRatingLyrics?: number;
  musicRatingReplay?: number;
  musicRatingVibe?: number;
  musicFavLyric?: string;
  musicRecommend?: boolean;
  musicGenres?: string[];
  musicPreviewUrl?: string;
  musicCoverUrl?: string;
  bookCoverUrl?: string;
  filmCoverUrl?: string;
  // film review template (community posts)
  filmTitle?: string;
  filmDirector?: string;
  filmOverallRating?: number;
  filmRatingStory?: number;
  filmRatingActing?: number;
  filmRatingVisuals?: number;
  filmRatingPacing?: number;
  filmFavLine?: string;
  filmRecommend?: boolean;
  filmGenres?: string[];
  // event template + RSVP (community posts)
  eventPostTitle?: string;  // WP post title = the event name (item.title holds body text)
  ticketUrl?: string;
  rsvpEnabled?: boolean;
  rsvpCapacity?: number;
  rsvpCount?: number;
  rsvpPrice?: number;
  rsvpPriceCurrency?: string;
  // reactions (community + pulse)
  reactions?: { love: number; fire: number; clap: number };
  wpId?: string;
  // stoop embed — cluster ID embedded in an Update post body
  stoopClusterId?: number;
}

function stripHtml(html: string): string {
  // Preserve paragraph breaks before stripping tags — otherwise multi-paragraph
  // excerpts collapse into one continuous line on feed cards.
  return html
    .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/** Parse community attribution from a WP post. Prefers proper meta fields;
 *  falls back to the legacy HTML-comment format for any old posts. */
function parseCommunityData(
  meta: Record<string, string> | null | undefined,
  content: string
): { authorName: string; imageUrl: string | null; tag: string | null; tier: string | null } {
  if (meta?.community_author_name) {
    return {
      authorName: meta.community_author_name,
      imageUrl:   meta.community_image_url || null,
      tag:        meta.community_tag || null,
      tier:       meta.community_author_tier || null,
    };
  }
  // Legacy fallback — HTML comment embedded in content.
  const match = content.match(/<!--community:(\{[\s\S]*?\})-->/);
  if (!match) return { authorName: "", imageUrl: null, tag: null, tier: null };
  try {
    const data = JSON.parse(match[1]);
    return {
      authorName: data.authorName ?? "",
      imageUrl:   data.imageUrl ?? null,
      tag:        data.tag ?? null,
      tier:       data.tier ?? null,
    };
  } catch {
    return { authorName: "", imageUrl: null, tag: null, tier: null };
  }
}

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const WP_BASE = `${WP_URL}/wp-json/wp/v2`;

/** Fetch the latest community posts from the culture_post CPT. */
export async function getCommunityPosts(): Promise<FeedItem[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let res: Response;
  try {
    res = await fetch(
      `${WP_BASE}/community-posts?per_page=24&orderby=date&order=desc&_fields=id,slug,date,title,content,meta,comment_count,community_author_meta,community_event_meta,community_hub_meta&meta_fields=community_author_name,community_author_id,community_author_username,community_author_avatar,community_tag,community_region,community_author_tier,community_image_url,community_link_url,community_og_title,community_og_description,community_og_image,reaction_love,reaction_fire,reaction_clap,_template_type,_linked_directory_id,_linked_directory_slug,_star_rating,_location_name,_poll_options,_poll_expires_at,_gallery_images,_video_url,_showcase_title,_itinerary_title,_itinerary_stops,_food_dish_name,_food_rating_taste,_food_rating_value,_food_rating_vibe,_book_title,_book_author,_book_status,_book_overall_rating,_book_rating_writing,_book_rating_story,_book_rating_characters,_book_rating_pacing,_book_fav_quote,_book_recommend,_book_genres,_book_cover_url,_music_title,_music_artist,_music_overall_rating,_music_rating_production,_music_rating_lyrics,_music_rating_replay,_music_rating_vibe,_music_fav_lyric,_music_recommend,_music_genres,_music_cover_url,_music_preview_url,_film_title,_film_director,_film_overall_rating,_film_rating_story,_film_rating_acting,_film_rating_visuals,_film_rating_pacing,_film_fav_line,_film_recommend,_film_genres,_film_cover_url,_event_date,_event_end_date,_event_venue,_event_city,_event_address,_event_admission,_event_ticket_url,_event_category,_hub_id,_stoop_cluster_id`,
      { next: { revalidate: 300, tags: ["community-posts"] }, signal: ctrl.signal }
    );
  } catch { clearTimeout(timer); return []; }
  clearTimeout(timer);
  if (!res.ok) return [];
  const posts: any[] = await res.json().catch(() => []);

  return posts.map((post) => {
    const raw = post.content?.rendered ?? "";
    const m = (post.meta ?? {}) as Record<string, any>;
    const { authorName, imageUrl, tag, tier } = parseCommunityData(m, raw);
    // community_author_meta is live-resolved server-side (current display
    // name/avatar) — prefer it over the raw meta above, which is a snapshot
    // frozen at the moment the post was created and goes stale the instant
    // the author renames or re-avatars.
    const liveAuthor = post.community_author_meta as { name?: string; avatar?: string } | null | undefined;
    // A YouTube URL typed directly into a post's body (as opposed to going
    // through the Pro-only inline link-preview UI, which separately saves
    // community_link_url/_video_url) never populates either of those meta
    // fields — WordPress's own oEmbed auto-embed expands the bare URL into
    // an <iframe> within content.rendered instead, which stripHtml() below
    // then deletes entirely while building the plain-text title, with
    // nothing left over for the FeedCard/CommunityDetailModal video-embed
    // detection to find. Recovering the video ID from that auto-embedded
    // iframe here, before stripping, so the embed isn't silently lost.
    const ytEmbedMatch = raw.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/);
    const recoveredVideoUrl = ytEmbedMatch ? `https://www.youtube.com/watch?v=${ytEmbedMatch[1]}` : undefined;
    // Preserve paragraph breaks before stripping HTML tags
    const withBreaks = raw
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
      .replace(/<br\s*\/?>/gi, "\n");
    const bodyText = decodeHtml(stripHtml(withBreaks));
    const textContent = bodyText || decodeHtml(stripHtml(post.title?.rendered ?? ""));

    return {
      id: `community-${post.id}`,
      type: "community" as const,
      title: textContent,
      slug: post.slug,
      date: post.date,
      image: imageUrl ?? undefined,
      href: `/community/${post.slug}`,
      communityAuthor: liveAuthor?.name || authorName || (post.excerpt?.rendered ? stripHtml(post.excerpt.rendered) : ""),
      communityAuthorUsername: (m.community_author_username as string) || undefined,
      communityAuthorAvatar: liveAuthor?.avatar || (m.community_author_avatar as string) || undefined,
      communityAuthorId: m.community_author_id ? Number(m.community_author_id) : undefined,
      communityTag: tag ?? "",
      communityTier: tier ?? undefined,
      region: (m.community_region as string) || undefined,
      sourceUrl: (m.community_link_url as string) || undefined,
      source: m.community_link_url
        ? (() => { try { return new URL(m.community_link_url as string).hostname.replace(/^www\./, ""); } catch { return ""; } })()
        : undefined,
      ogTitle: (m.community_og_title as string) || undefined,
      ogDescription: (m.community_og_description as string) || undefined,
      ogImage: (m.community_og_image as string) || undefined,
      commentCount: Number(post.comment_count ?? 0),
      reactions: {
        love: Number(m.reaction_love ?? 0),
        fire: Number(m.reaction_fire ?? 0),
        clap: Number(m.reaction_clap ?? 0),
      },
      wpId: String(post.id),
      hubId: m._hub_id ? Number(m._hub_id) : undefined,
      hubName: post.community_hub_meta?.name || undefined,
      hubSlug: post.community_hub_meta?.slug || undefined,
      hubIsOfficial: Boolean(post.community_hub_meta?.is_official),
      // Template fields — prefer community_event_meta (reliable REST field) to
      // detect event posts; _template_type is the authoritative stored value but
      // may not come back if the meta_fields filter param is ignored.
      templateType: (post.community_event_meta != null ? "event" : null) ?? m._template_type ?? "post",
      linkedDirectoryId: m._linked_directory_id ? Number(m._linked_directory_id) : undefined,
      linkedDirectorySlug: (m._linked_directory_slug as string) || undefined,
      starRating: m._star_rating ? Number(m._star_rating) : undefined,
      locationName: m._location_name || undefined,
      pollOptions: m._poll_options ? (typeof m._poll_options === "string" ? (() => { try { return JSON.parse(m._poll_options); } catch { return undefined; } })() : m._poll_options) : undefined,
      pollExpiresAt: m._poll_expires_at || undefined,
      galleryImages: m._gallery_images ? (typeof m._gallery_images === "string" ? (() => { try { return JSON.parse(m._gallery_images); } catch { return undefined; } })() : m._gallery_images) : undefined,
      videoUrl: m._video_url || recoveredVideoUrl || undefined,
      itineraryStops: m._itinerary_stops ? (typeof m._itinerary_stops === "string" ? (() => { try { return JSON.parse(m._itinerary_stops); } catch { return undefined; } })() : m._itinerary_stops) : undefined,
      showcaseTitle: m._showcase_title || undefined,
      itineraryTitle: m._itinerary_title || undefined,
      foodDishName: m._food_dish_name || undefined,
      foodRatingTaste: m._food_rating_taste ? Number(m._food_rating_taste) : undefined,
      foodRatingValue: m._food_rating_value ? Number(m._food_rating_value) : undefined,
      foodRatingVibe: m._food_rating_vibe ? Number(m._food_rating_vibe) : undefined,
      // Book review template
      bookTitle: m._book_title || undefined,
      bookAuthor: m._book_author || undefined,
      bookStatus: m._book_status || undefined,
      bookOverallRating: m._book_overall_rating ? Number(m._book_overall_rating) : undefined,
      bookRatingWriting: m._book_rating_writing ? Number(m._book_rating_writing) : undefined,
      bookRatingStory: m._book_rating_story ? Number(m._book_rating_story) : undefined,
      bookRatingCharacters: m._book_rating_characters ? Number(m._book_rating_characters) : undefined,
      bookRatingPacing: m._book_rating_pacing ? Number(m._book_rating_pacing) : undefined,
      bookFavQuote: m._book_fav_quote || undefined,
      bookRecommend: m._book_recommend === "1" ? true : m._book_recommend === "0" ? false : undefined,
      bookGenres: m._book_genres ? (typeof m._book_genres === "string" ? (() => { try { return JSON.parse(m._book_genres); } catch { return undefined; } })() : m._book_genres) : undefined,
      // Music review template
      musicTitle: m._music_title || undefined,
      musicArtist: m._music_artist || undefined,
      musicOverallRating: m._music_overall_rating ? Number(m._music_overall_rating) : undefined,
      musicRatingProduction: m._music_rating_production ? Number(m._music_rating_production) : undefined,
      musicRatingLyrics: m._music_rating_lyrics ? Number(m._music_rating_lyrics) : undefined,
      musicRatingReplay: m._music_rating_replay ? Number(m._music_rating_replay) : undefined,
      musicRatingVibe: m._music_rating_vibe ? Number(m._music_rating_vibe) : undefined,
      musicFavLyric: m._music_fav_lyric || undefined,
      musicRecommend: m._music_recommend === "1" ? true : m._music_recommend === "0" ? false : undefined,
      musicGenres: m._music_genres ? (typeof m._music_genres === "string" ? (() => { try { return JSON.parse(m._music_genres); } catch { return undefined; } })() : m._music_genres) : undefined,
      musicPreviewUrl: m._music_preview_url || undefined,
      musicCoverUrl: m._music_cover_url || undefined,
      bookCoverUrl: m._book_cover_url || undefined,
      // Film review template
      filmTitle: m._film_title || undefined,
      filmDirector: m._film_director || undefined,
      filmOverallRating: m._film_overall_rating ? Number(m._film_overall_rating) : undefined,
      filmRatingStory: m._film_rating_story ? Number(m._film_rating_story) : undefined,
      filmRatingActing: m._film_rating_acting ? Number(m._film_rating_acting) : undefined,
      filmRatingVisuals: m._film_rating_visuals ? Number(m._film_rating_visuals) : undefined,
      filmRatingPacing: m._film_rating_pacing ? Number(m._film_rating_pacing) : undefined,
      filmFavLine: m._film_fav_line || undefined,
      filmRecommend: m._film_recommend === "1" ? true : m._film_recommend === "0" ? false : undefined,
      filmGenres: m._film_genres ? (typeof m._film_genres === "string" ? (() => { try { return JSON.parse(m._film_genres); } catch { return undefined; } })() : m._film_genres) : undefined,
      filmCoverUrl: m._film_cover_url || undefined,
      // Event template (community-organiser events)
      eventPostTitle: ((post.community_event_meta != null || m._template_type === "event") && post.title?.rendered)
        ? decodeHtml(post.title.rendered.replace(/<[^>]+>/g, ""))
        : undefined,
      eventDate: m._event_date || undefined,
      endDate: m._event_end_date || undefined,
      location: m._event_venue || undefined,
      venueAddress: m._event_address || undefined,
      city: m._event_city || undefined,
      admission: m._event_admission || undefined,
      eventCategory: m._event_category || undefined,
      ticketUrl: m._event_ticket_url || undefined,
      organiserName: post.community_event_meta?.organiser_name || undefined,
      organiserSlug: post.community_event_meta?.organiser_slug || undefined,
      rsvpEnabled: post.community_event_meta?.rsvp_enabled ?? undefined,
      rsvpCapacity: post.community_event_meta?.rsvp_capacity ?? undefined,
      rsvpCount: post.community_event_meta?.rsvp_count ?? undefined,
      rsvpPrice: post.community_event_meta?.rsvp_price ?? undefined,
      rsvpPriceCurrency: post.community_event_meta?.rsvp_price_currency ?? undefined,
      isFeatured: Boolean(post.community_event_meta?.is_featured),
      organiserDirectoryId: post.community_event_meta?.organiser_id ? Number(post.community_event_meta.organiser_id) : undefined,
      stoopClusterId: m._stoop_cluster_id ? Number(m._stoop_cluster_id) : undefined,
    };
  });
}

export async function getUnifiedFeed(): Promise<FeedItem[]> {
  const [
    pulseResult,
    eventsResult,
    quotesResult,
    communityResult,
  ] = await Promise.allSettled([
    getPulseStories({ perPage: 40 }),
    getEventsForFeed(30, { revalidate: 300 }),
    getWPQuotes({ first: 50 }),
    getCommunityPosts(),
  ]);

  const items: FeedItem[] = [];

  // Pulse stories
  if (pulseResult.status === "fulfilled") {
    for (const story of pulseResult.value) {
      items.push({
        id: `pulse-${story.id}`,
        type: "pulse",
        title: decodeHtml(story.title?.rendered ?? ""),
        slug: story.slug,
        date: story.date,
        excerpt: stripHtml(story.excerpt?.rendered ?? ""),
        body: story.content?.rendered ?? "",
        image: story._embedded?.["wp:featuredmedia"]?.[0]?.source_url,
        href: `/pulse/${story.slug}`,
        arm: story.meta?.pulse_arm_label ?? "",
        region: story.meta?.pulse_region_label ?? "",
        category: story._embedded?.["wp:term"]?.flat()
          ?.find((t) => t.taxonomy === "pulse-categories")?.name ?? "",
        source: story.meta?.pulse_source ?? "",
        sourceUrl: story.meta?.pulse_external_url ?? "",
        ogTitle: story.meta?.pulse_og_title ?? "",
        ogDescription: story.meta?.pulse_og_description ?? "",
        ogImage: story.meta?.pulse_og_image ?? "",
        commentCount: story.comment_count ?? 0,
        reactions: {
          love: Number((story.meta as any)?.reaction_love ?? 0),
          fire: Number((story.meta as any)?.reaction_fire ?? 0),
          clap: Number((story.meta as any)?.reaction_clap ?? 0),
        },
        wpId: String(story.id),
      });
    }
  }

  // Events / Happenings
  if (eventsResult.status === "fulfilled" && Array.isArray(eventsResult.value)) {
    for (const event of eventsResult.value) {
      items.push({
        id: `happening-${event.slug}`,
        type: "happening",
        title: decodeHtml(event.title ?? ""),
        slug: event.slug,
        date: event.date ?? event.eventDate ?? "",
        excerpt: decodeHtml(
          stripHtml(
            (event.excerpt ?? "")
              .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n")
              .replace(/<br\s*\/?>/gi, "\n")
          )
        ),
        body: event.content ?? event.excerpt ?? "",
        image: event.featuredImage?.node?.sourceUrl || event.eventImageUrl,
        href: `/events/${event.slug}`,
        eventDate: event.eventDate ?? "",
        endDate: event.endDate ?? "",
        openingHours: event.openingHours ?? "",
        location: event.location ?? "",
        city: event.city ?? "",
        venueAddress: event.venueAddress ?? "",
        admission: event.admission ?? "",
        eventCategory: event.cultureInterests?.nodes?.[0]?.name ?? "",
        organiserName: event.organiserName || undefined,
        organiserSlug: event.organiserSlug || undefined,
        organiserDirectoryId: event.organiserDirectoryId ?? undefined,
        isFeatured: Boolean(event.isFeatured),
        isLiterati: Boolean(event.isLiterati),
        rsvpCount: Number(event.rsvpCount) || 0,
      });
    }
  }

  // Culture Quotes
  if (quotesResult.status === "fulfilled" && quotesResult.value?.cultureQuotes?.nodes) {
    for (const quote of quotesResult.value.cultureQuotes.nodes) {
      items.push({
        id: `quote-${quote.slug}`,
        type: "quote",
        title: decodeHtml(stripHtml(quote.content ?? quote.title ?? "")),
        slug: quote.slug,
        date: quote.date,
        href: `/quotes/${quote.databaseId}-${quote.slug}`,
        wpId: String(quote.databaseId),
        quoteSource: quote.quoteSource ?? "",
        quoteAuthor: quote.quoteAuthorName || quote.quoteAuthors?.nodes?.[0]?.name || "",
        quoteSharingReason: quote.quoteSharingReason ?? "",
        quoteType: quote.quoteType ?? "",
        communityAuthor: quote.communityAuthor || "",
        communityAuthorUsername: quote.communityAuthorUsername || undefined,
        communityAuthorAvatar: quote.communityAuthorAvatar || undefined,
      });
    }
  }

  // Community posts
  if (communityResult.status === "fulfilled") {
    items.push(...communityResult.value);
  }

  // Sort newest first
  items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return items;
}
