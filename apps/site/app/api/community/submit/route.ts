import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { revalidatePath, revalidateTag } from "next/cache";
import { authOptions } from "@/lib/auth";
import { checkPostSpam, checkBlocklist, getReviewDays } from "@/lib/spam-protection";

function getAuth() {
  return Buffer.from(`${process.env.WP_USERNAME ?? ""}:${process.env.WP_APP_PASSWORD ?? ""}`).toString("base64");
}

export const runtime = "nodejs";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const BASE = `${WP_URL}/wp-json/wp/v2`;
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";


const TAGS = ["Music", "Fashion", "Art", "Film", "Food", "Sport", "Travel", "Ideas", "Literature", "Design", "Tech"] as const;
type Tag = (typeof TAGS)[number];

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "You must be signed in to post." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const {
    text, imageUrl, tag, region, authorAvatar, linkUrl, ogTitle, ogDescription, ogImage,
    template_type, linked_directory_id, linked_directory_slug, star_rating, location_name, location_lat, location_lng,
    poll_options, poll_expires_at, itinerary_stops, gallery_images, video_url,
    food_dish_name, food_rating_taste, food_rating_value, food_rating_vibe,
    game_title, game_studio, game_cover_url, game_overall_rating,
    artwork_title, artwork_artist, artwork_image_url, art_overall_rating,
    book_title, book_author, book_status, book_overall_rating,
    book_rating_writing, book_rating_story, book_rating_characters, book_rating_pacing,
    book_fav_quote, book_genres,
    book_progress_pages, book_progress_total, book_reading_pace, book_reading_mood,
    music_title, music_artist, music_shelf_status, music_overall_rating,
    music_rating_production, music_rating_lyrics, music_rating_replay, music_rating_vibe,
    music_fav_lyric, music_genres, music_preview_url, music_cover_url,
    book_cover_url,
    film_title, film_director, film_shelf_status, film_overall_rating,
    film_rating_story, film_rating_acting, film_rating_visuals, film_rating_pacing,
    film_fav_line, film_genres, film_cover_url,
    event_title, event_date, event_end_date, event_venue, event_city, event_address,
    event_admission, ticket_url, event_category, organiser_directory_id,
    rsvp_enabled, rsvp_capacity, rsvp_price, rsvp_price_currency, hub_id,
  } = body as {
    text?: string;
    imageUrl?: string;
    tag?: string;
    region?: string;
    authorAvatar?: string;
    linkUrl?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
    template_type?: string;
    linked_directory_id?: number;
    linked_directory_slug?: string;
    star_rating?: number;
    location_name?: string;
    location_lat?: number;
    location_lng?: number;
    poll_options?: { text: string }[];
    poll_expires_at?: string;
    itinerary_stops?: { name: string; lat: number; lng: number; note: string; image_url: string }[];
    gallery_images?: string[];
    video_url?: string;
    food_dish_name?: string;
    food_rating_taste?: number;
    food_rating_value?: number;
    food_rating_vibe?: number;
    game_title?: string;
    game_studio?: string;
    game_cover_url?: string;
    game_overall_rating?: number;
    artwork_title?: string;
    artwork_artist?: string;
    artwork_image_url?: string;
    art_overall_rating?: number;
    book_title?: string;
    book_author?: string;
    book_status?: string;
    book_overall_rating?: number;
    book_rating_writing?: number;
    book_rating_story?: number;
    book_rating_characters?: number;
    book_rating_pacing?: number;
    book_fav_quote?: string;
    book_genres?: string[];
    book_progress_pages?: number;
    book_progress_total?: number;
    book_reading_pace?: string;
    book_reading_mood?: string;
    music_title?: string;
    music_artist?: string;
    music_shelf_status?: string;
    music_overall_rating?: number;
    music_rating_production?: number;
    music_rating_lyrics?: number;
    music_rating_replay?: number;
    music_rating_vibe?: number;
    music_fav_lyric?: string;
    music_genres?: string[];
    music_preview_url?: string;
    music_cover_url?: string;
    book_cover_url?: string;
    film_title?: string;
    film_director?: string;
    film_shelf_status?: string;
    film_overall_rating?: number;
    film_rating_story?: number;
    film_rating_acting?: number;
    film_rating_visuals?: number;
    film_rating_pacing?: number;
    film_fav_line?: string;
    film_genres?: string[];
    film_cover_url?: string;
    event_title?: string;
    event_date?: string;
    event_end_date?: string;
    event_venue?: string;
    event_city?: string;
    event_address?: string;
    event_admission?: string;
    ticket_url?: string;
    event_category?: string;
    organiser_directory_id?: number;
    rsvp_enabled?: boolean;
    rsvp_capacity?: number;
    rsvp_price?: number;
    rsvp_price_currency?: string;
    hub_id?: number;
  };

  const ALLOWED_TEMPLATES = ["post", "hidden-gem", "food-review", "book-review", "music-review", "film-review", "game-review", "art-review", "project", "poll", "itinerary", "event"];
  const templateType = ALLOWED_TEMPLATES.includes(template_type ?? "") ? template_type! : "post";

  const user = session.user as any;
  const userId: string = String(user?.id ?? user?.databaseId ?? "");
  const sessionTier: string = user?.tier ?? "";
  const isPro = sessionTier === "patron";

  // Event creation requires Moveee Pro or Culture Contributor (500 rep) — same floor
  // enforced on the mobile event-template submit path (handle_submit_post()).
  if (templateType === "event" && !isPro && (user?.reputation ?? 0) < 500) {
    return NextResponse.json(
      { error: "Creating events requires Moveee Pro membership or Culture Contributor status (500 points)." },
      { status: 403 }
    );
  }

  // Poll and itinerary creation requires Moveee Pro or Taste Maker (2,500 rep) — same
  // floor enforced on the mobile path (handle_submit_post()).
  if ((templateType === "poll" || templateType === "itinerary") && !isPro && (user?.reputation ?? 0) < 2500) {
    return NextResponse.json(
      { error: "Poll and itinerary posts require Moveee Pro membership or Taste Maker status (2,500 points)." },
      { status: 403 }
    );
  }

  // Hub-scoped post (docs/hubs-plan.md §3.2). Never trust the client-side
  // template filter alone — re-validate against the Hub's own record. This
  // route bypasses the PHP handle_submit_post() gate entirely (calls native
  // WP REST directly, per the pre-existing web-composer architecture), so
  // this check has to be reimplemented here, same as the reputation gates above.
  const hubIdNum = hub_id != null ? Number(hub_id) : 0;
  if (hubIdNum) {
    const [hubRes, statusRes] = await Promise.all([
      fetch(`${WP_URL}/wp-json/culture/v1/hub/${hubIdNum}`, {
        headers: { Authorization: `Bearer ${API_SECRET}` },
        cache: "no-store",
      }),
      fetch(`${WP_URL}/wp-json/culture/v1/hub/${hubIdNum}/status?user_id=${userId}`, {
        headers: { Authorization: `Bearer ${API_SECRET}` },
        cache: "no-store",
      }),
    ]);
    if (!hubRes.ok) {
      return NextResponse.json({ error: "This Hub does not exist." }, { status: 400 });
    }
    const hub = await hubRes.json();
    if (hub.status !== "active") {
      return NextResponse.json({ error: "This Hub is archived and no longer accepting posts." }, { status: 400 });
    }
    const hubStatus = statusRes.ok ? await statusRes.json() : { isMember: false };
    if (!hubStatus.isMember) {
      return NextResponse.json({ error: "You must join this Hub before posting." }, { status: 403 });
    }
    if (!Array.isArray(hub.allowedTemplates) || !hub.allowedTemplates.includes(templateType)) {
      return NextResponse.json({ error: "This Hub does not allow that post type." }, { status: 403 });
    }
  }

  const content = (text ?? "").trim();

  const SHELF_PRIVATE_BOOK   = ["Want to Read", "Reading"];
  const SHELF_PRIVATE_MUSIC  = ["Want to Listen"];
  const SHELF_PRIVATE_FILM   = ["Want to Watch"];
  const isShelfPrivate =
    (templateType === "book-review"  && book_status  != null && SHELF_PRIVATE_BOOK.includes(book_status)) ||
    (templateType === "music-review" && music_shelf_status != null && SHELF_PRIVATE_MUSIC.includes(music_shelf_status)) ||
    (templateType === "film-review"  && film_shelf_status  != null && SHELF_PRIVATE_FILM.includes(film_shelf_status));

  if (templateType === "event") {
    if (!event_title?.trim()) {
      return NextResponse.json({ error: "Event name is required." }, { status: 400 });
    }
    if (!event_date) {
      return NextResponse.json({ error: "Event start date is required." }, { status: 400 });
    }
  } else if (!isShelfPrivate && (!content || content.length < 3)) {
    return NextResponse.json({ error: "Post must be at least 3 characters." }, { status: 400 });
  }

  const MAX_CHARS: Record<string, number> = {
    post: 280 * 5,
    "hidden-gem": 500,
    "food-review": 500,
    "book-review": 800,
    "music-review": 800,
    "film-review": 800,
    "game-review": 800,
    "art-review": 800,
    "project": 500,
    poll: 280,
    itinerary: 300,
    event: 1000,
  };
  const maxChars = MAX_CHARS[templateType] ?? 3000;
  if (content.length > maxChars) {
    return NextResponse.json({ error: `Post must be ${maxChars} characters or fewer.` }, { status: 400 });
  }
  const wordCount = content.split(/\s+/).filter(Boolean).length;
  if (wordCount > 600) {
    return NextResponse.json({ error: "Post must be 600 words or fewer." }, { status: 400 });
  }

  if (poll_options !== undefined) {
    if (!Array.isArray(poll_options) || poll_options.length < 2 || poll_options.length > 6) {
      return NextResponse.json({ error: "Polls must have between 2 and 6 options." }, { status: 400 });
    }
    for (const opt of poll_options) {
      if (!opt || typeof opt.text !== "string" || !opt.text.trim()) {
        return NextResponse.json({ error: "Each poll option must have non-empty text." }, { status: 400 });
      }
      if (opt.text.trim().length > 120) {
        return NextResponse.json({ error: "Poll option text must be 120 characters or fewer." }, { status: 400 });
      }
    }
  }

  const spamCheck = checkPostSpam(userId, content, sessionTier);
  if (!spamCheck.allowed) {
    return NextResponse.json({ error: spamCheck.reason }, { status: spamCheck.status });
  }

  // Both blocklist and review-days come from the same cached WP fetch — no extra round-trip.
  const [blocklistCheck, reviewDays] = await Promise.all([
    checkBlocklist(content),
    getReviewDays(),
  ]);
  if (!blocklistCheck.allowed) {
    return NextResponse.json({ error: blocklistCheck.reason }, { status: blocklistCheck.status });
  }

  // New-member moderation: accounts newer than the admin-configured review period go to pending.
  const REVIEW_DAYS_S = reviewDays * 24 * 60 * 60;
  const registeredAt: number = user?.registeredAt ?? 0;
  const isNewAccount = REVIEW_DAYS_S > 0 && registeredAt > 0 && (Date.now() / 1000 - registeredAt) < REVIEW_DAYS_S;
  const postStatus = isShelfPrivate ? "private" : (isNewAccount ? "pending" : "publish");

  const validTag = tag && (TAGS as readonly string[]).includes(tag) ? tag : null;
  const authorName: string = user?.name ?? user?.displayName ?? user?.username ?? "Community Member";
  const authorId: string = userId;

  const escHtml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const title = templateType === "event"
    ? event_title!.trim().slice(0, 150)
    : content.slice(0, 80) + (content.length > 80 ? "…" : "");
  const htmlContent = content ? `<p>${escHtml(content).replace(/\n/g, "</p><p>")}</p>` : "";

  // RSVP enabling/capacity is Moveee Pro only — silently ignored for non-Pro posters
  // rather than failing the whole submit, mirroring handle_submit_post() on mobile.
  const rsvpEnabled = templateType === "event" && isPro && !!rsvp_enabled;

  const createRes = await fetch(`${BASE}/community-posts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${getAuth()}` },
    body: JSON.stringify({
      title,
      content: htmlContent,
      status: postStatus,
      comment_status: "open",
      author: Number(userId),
      meta: {
        community_author_name:   authorName,
        community_author_id:     authorId,
        community_author_username: user?.username ?? "",
        community_author_avatar: authorAvatar?.trim() || (user?.avatarUrl ?? ""),
        community_image_url:     imageUrl?.trim() || "",
        community_tag:          validTag ?? "",
        community_region:       region?.trim() || "",
        community_author_tier:  sessionTier,
        community_link_url:     linkUrl?.trim() || "",
        community_og_title:     ogTitle?.trim() || "",
        community_og_description: ogDescription?.trim() || "",
        community_og_image:     ogImage?.trim() || "",
        _template_type:         templateType,
        ...(hubIdNum && { _hub_id: hubIdNum }),
        _location_name:         location_name?.trim() || "",
        ...(linked_directory_id != null               && { _linked_directory_id: linked_directory_id }),
        ...(linked_directory_slug?.trim()             && { _linked_directory_slug: linked_directory_slug.trim() }),
        _poll_options:          poll_options ? JSON.stringify(poll_options.map(o => ({ text: o.text, votes: 0 }))) : "",
        _poll_expires_at:       poll_expires_at || "",
        _poll_voters:           poll_options ? "[]" : "",
        _itinerary_stops:       itinerary_stops ? JSON.stringify(itinerary_stops) : "",
        _gallery_images:        gallery_images ? JSON.stringify(gallery_images) : "",
        _video_url:             video_url?.trim() || "",
        _food_dish_name:        food_dish_name?.trim() || "",
        ...(star_rating != null && star_rating !== 0  && { _star_rating: star_rating }),
        ...(location_lat != null                      && { _location_lat: location_lat }),
        ...(location_lng != null                      && { _location_lng: location_lng }),
        ...(food_rating_taste != null                 && { _food_rating_taste: food_rating_taste }),
        ...(food_rating_value != null                 && { _food_rating_value: food_rating_value }),
        ...(food_rating_vibe != null                  && { _food_rating_vibe: food_rating_vibe }),
        ...(templateType === "book-review" && {
          _book_title:               book_title?.trim() || "",
          _book_author:              book_author?.trim() || "",
          ...(book_status && { _book_status: book_status }),
          ...(book_status === "Finished" && {
            _book_overall_rating:    Math.max(1, Math.min(5, Number(book_overall_rating) || 0)),
            _book_rating_writing:    Math.max(0, Math.min(5, Number(book_rating_writing) || 0)),
            _book_rating_story:      Math.max(0, Math.min(5, Number(book_rating_story) || 0)),
            _book_rating_characters: Math.max(0, Math.min(5, Number(book_rating_characters) || 0)),
            _book_rating_pacing:     Math.max(0, Math.min(5, Number(book_rating_pacing) || 0)),
            _book_fav_quote:         book_fav_quote?.trim() || "",
          }),
          ...(book_status === "Reading" && {
            ...(book_progress_pages != null && { _book_progress_pages: Math.max(0, Number(book_progress_pages)) }),
            ...(book_progress_total != null && { _book_progress_total: Math.max(0, Number(book_progress_total)) }),
            ...(book_reading_pace   && { _book_reading_pace: book_reading_pace }),
            ...(book_reading_mood   && { _book_reading_mood: book_reading_mood }),
          }),
          ...(Array.isArray(book_genres) && book_genres.length > 0 && { _book_genres: JSON.stringify(book_genres) }),
          ...(book_cover_url && { _book_cover_url: book_cover_url }),
        }),
        ...(templateType === "music-review" && {
          _music_title:               music_title?.trim() || "",
          _music_artist:              music_artist?.trim() || "",
          ...(music_shelf_status && { _music_shelf_status: music_shelf_status }),
          ...((music_shelf_status === "Listened" || !music_shelf_status) && {
            _music_overall_rating:    Math.max(1, Math.min(5, Number(music_overall_rating) || 0)),
            _music_rating_production: Math.max(0, Math.min(5, Number(music_rating_production) || 0)),
            _music_rating_lyrics:     Math.max(0, Math.min(5, Number(music_rating_lyrics) || 0)),
            _music_rating_replay:     Math.max(0, Math.min(5, Number(music_rating_replay) || 0)),
            _music_rating_vibe:       Math.max(0, Math.min(5, Number(music_rating_vibe) || 0)),
            _music_fav_lyric:         music_fav_lyric?.trim() || "",
          }),
          ...(Array.isArray(music_genres) && music_genres.length > 0 && { _music_genres: JSON.stringify(music_genres) }),
          ...(music_preview_url && { _music_preview_url: music_preview_url }),
          ...(music_cover_url && { _music_cover_url: music_cover_url }),
        }),
        ...(templateType === "film-review" && {
          _film_title:               film_title?.trim() || "",
          _film_director:            film_director?.trim() || "",
          ...(film_shelf_status && { _film_shelf_status: film_shelf_status }),
          ...((film_shelf_status === "Watched" || !film_shelf_status) && {
            _film_overall_rating:    Math.max(1, Math.min(5, Number(film_overall_rating) || 0)),
            _film_rating_story:      Math.max(0, Math.min(5, Number(film_rating_story) || 0)),
            _film_rating_acting:     Math.max(0, Math.min(5, Number(film_rating_acting) || 0)),
            _film_rating_visuals:    Math.max(0, Math.min(5, Number(film_rating_visuals) || 0)),
            _film_rating_pacing:     Math.max(0, Math.min(5, Number(film_rating_pacing) || 0)),
            _film_fav_line:          film_fav_line?.trim() || "",
          }),
          ...(Array.isArray(film_genres) && film_genres.length > 0 && { _film_genres: JSON.stringify(film_genres) }),
          ...(film_cover_url && { _film_cover_url: film_cover_url }),
        }),
        ...(templateType === "game-review" && {
          _game_title:          game_title?.trim() || "",
          _game_studio:         game_studio?.trim() || "",
          _game_overall_rating: Math.max(1, Math.min(5, Number(game_overall_rating) || 0)),
          ...(game_cover_url && { _game_cover_url: game_cover_url }),
        }),
        ...(templateType === "art-review" && {
          _artwork_title:    artwork_title?.trim() || "",
          _artwork_artist:   artwork_artist?.trim() || "",
          _art_overall_rating: Math.max(1, Math.min(5, Number(art_overall_rating) || 0)),
          ...(artwork_image_url && { _artwork_image_url: artwork_image_url }),
        }),
        // For "discuss it" posts (templateType === "post") that link a directory entry,
        // save the entry title fields so FeedCard can display the linked item.
        ...(templateType === "post" && linked_directory_id != null && {
          ...(film_title?.trim()    && { _film_title:    film_title.trim() }),
          ...(book_title?.trim()    && { _book_title:    book_title.trim() }),
          ...(music_title?.trim()   && { _music_title:   music_title.trim() }),
          ...(artwork_title?.trim() && { _artwork_title: artwork_title.trim() }),
          ...(game_title?.trim()    && { _game_title:    game_title.trim() }),
        }),
        ...(templateType === "event" && {
          _event_date:                event_date || "",
          _event_end_date:            event_end_date?.trim() || "",
          _event_venue:               event_venue?.trim() || "",
          _event_city:                event_city?.trim() || "",
          _event_address:             event_address?.trim() || "",
          _event_admission:           event_admission?.trim() || "",
          _event_ticket_url:          ticket_url?.trim() || "",
          _event_category:            event_category || "",
          ...(organiser_directory_id != null && { _culture_event_organiser_id: organiser_directory_id }),
          _culture_rsvp_enabled:       rsvpEnabled,
          _culture_rsvp_capacity:      rsvpEnabled ? Math.max(0, Number(rsvp_capacity) || 0) : 0,
          ...(rsvpEnabled && rsvp_price && rsvp_price > 0 && {
            _culture_rsvp_price:          Math.round(rsvp_price),
            _culture_rsvp_price_currency: rsvp_price_currency?.trim() || "NGN",
          }),
        }),
      },
    }),
    cache: "no-store",
  });

  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    return NextResponse.json({ error: (err as any).message || `HTTP ${createRes.status}` }, { status: 500 });
  }

  const post = await createRes.json();

  // Gamification award, rep-tier snapshot, @mention notifications,
  // Follow-system "notify on new post", and Hub follower notifications all
  // fire automatically server-side via the rest_after_insert_culture_post
  // hook (class-culture-rest-api.php's handle_community_post_created) — it
  // runs for every REST-created culture_post regardless of route, so no
  // extra round-trip is needed here.

  // Bust both the Full Route Cache and the Data Cache so the feed shows new
  // posts immediately after router.refresh() is called client-side.
  if (postStatus === "publish") {
    revalidatePath("/feed");
    revalidateTag("community-posts", {} as any);
    if (linked_directory_slug?.trim()) {
      revalidatePath(`/directory/${linked_directory_slug.trim()}`);
    }
  }

  return NextResponse.json({
    success: true,
    id: post.id,
    slug: post.slug,
    pending: postStatus === "pending",
    message: postStatus === "pending"
      ? "Your post is under review and will appear shortly."
      : undefined,
  });
}
