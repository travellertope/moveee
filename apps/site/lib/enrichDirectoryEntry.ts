/**
 * Real-time cover + description enrichment for newly created directory entries.
 *
 * Called from /api/directory/quick-create after a new stub is created when
 * the caller didn't already supply a cover_image_url (i.e. the user typed a
 * title rather than selecting from a TMDB/Books search result). Runs with a
 * short timeout so the mobile response isn't blocked long.
 *
 * Film  → TMDB first (poster + overview); Wikipedia fallback for obscure/local
 *         films not in TMDB (description + thumbnail from the article's lead image)
 * Book  → Google Books (thumbnail + description)
 * Music → skipped (iTunes/Deezer have no synopsis worth seeding)
 * Place → skipped (Google Places photo requires key re-hosting, handled by
 *         the cron-driven auto-populate job instead)
 */

const WP_URL        = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET    = process.env.CULTURE_API_SECRET ?? "";
const TMDB_API_KEY  = process.env.TMDB_API_KEY ?? "";
const BOOKS_API_KEY = process.env.GOOGLE_BOOKS_API_KEY ?? "";

interface CatalogMatch {
  coverUrl?: string;
  description?: string;
  externalId?: string;
  externalSource?: string;
}

async function findFilmOnTmdb(title: string, year?: string): Promise<CatalogMatch | null> {
  if (!TMDB_API_KEY) return null;
  try {
    const params = new URLSearchParams({ api_key: TMDB_API_KEY, query: title, include_adult: "false" });
    if (year) params.set("year", year);
    const res = await fetch(`https://api.themoviedb.org/3/search/movie?${params}`).catch(() => null);
    if (!res?.ok) return null;
    const data = await res.json().catch(() => null);
    const match = (Array.isArray(data?.results) ? data.results : [])[0];
    if (!match) return null;
    return {
      coverUrl: match.poster_path ? `https://image.tmdb.org/t/p/w500${match.poster_path}` : undefined,
      description: typeof match.overview === "string" && match.overview.trim() ? match.overview : undefined,
      externalId: String(match.id),
      externalSource: "tmdb",
    };
  } catch { return null; }
}

// Wikipedia REST summary API — no key required, works for virtually any film
// with a Wikipedia article, including local/indie/international cinema that
// TMDB might not carry or might have without a poster.
async function findFilmOnWikipedia(title: string, year?: string): Promise<CatalogMatch | null> {
  try {
    // Try the most specific form first: "Title (year film)" or "Title (film)"
    const candidates = year
      ? [`${title} (${year} film)`, `${title} (film)`, title]
      : [`${title} (film)`, title];

    for (const slug of candidates) {
      const encoded = encodeURIComponent(slug.replace(/ /g, "_"));
      const res = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
        { headers: { "User-Agent": "Moveee/1.0" } }
      ).catch(() => null);
      if (!res?.ok) continue;
      const data = await res.json().catch(() => null);
      if (!data?.extract) continue;
      return {
        coverUrl: data.thumbnail?.source ?? undefined,
        description: data.extract,
        externalSource: "wikipedia",
      };
    }
    return null;
  } catch { return null; }
}

async function findFilmCover(title: string, year?: string): Promise<CatalogMatch | null> {
  const tmdb = await findFilmOnTmdb(title, year);
  // If TMDB found the film with a poster, use it.
  if (tmdb?.coverUrl) return tmdb;
  // TMDB matched but had no poster (or no TMDB key): fall back to Wikipedia.
  // Keep TMDB's description if it had one, prefer Wikipedia's if not.
  const wiki = await findFilmOnWikipedia(title, year);
  if (!wiki && !tmdb) return null;
  return {
    coverUrl: wiki?.coverUrl ?? tmdb?.coverUrl,
    description: tmdb?.description ?? wiki?.description,
    externalId: tmdb?.externalId,
    externalSource: tmdb?.externalId ? "tmdb" : "wikipedia",
  };
}

async function findBookCover(title: string, year?: string): Promise<CatalogMatch | null> {
  try {
    const params = new URLSearchParams({ q: `intitle:${title}`, maxResults: "3" });
    if (BOOKS_API_KEY) params.set("key", BOOKS_API_KEY);
    const res = await fetch(`https://www.googleapis.com/books/v1/volumes?${params}`).catch(() => null);
    if (!res?.ok) return null;
    const data = await res.json().catch(() => null);
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    const match =
      (year && items.find((i) => String(i?.volumeInfo?.publishedDate ?? "").startsWith(year))) ||
      items[0];
    const cover = match?.volumeInfo?.imageLinks?.thumbnail;
    if (!cover) return null;
    return {
      coverUrl: String(cover).replace(/^http:/, "https:"),
      description: typeof match.volumeInfo.description === "string" ? match.volumeInfo.description : undefined,
      externalId: String(match.id),
      externalSource: "google_books",
    };
  } catch { return null; }
}

/**
 * Best-effort enrichment: looks up the real cover + description for a newly
 * created film or book entry and stores them on the WP post.
 * Does nothing (and never throws) for entry types with no suitable catalog.
 */
export async function enrichDirectoryEntry(
  postId: number,
  title: string,
  entryType: string,
  year?: string,
): Promise<void> {
  let match: CatalogMatch | null = null;

  if (entryType === "film") {
    match = await findFilmCover(title, year);
  } else if (entryType === "book") {
    match = await findBookCover(title, year);
  }

  if (!match) return;

  // Attach cover when one was found — stores as WP featured image + _external_cover_url.
  if (match.coverUrl) await fetch(`${WP_URL}/wp-json/culture/v1/directory/attach-image`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_SECRET}` },
    body: JSON.stringify({
      post_id: postId,
      image_url: match.coverUrl,
      image_title: title,
      image_alt: title,
      external_source: match.externalSource,
      external_id: match.externalId,
    }),
    cache: "no-store",
  }).catch(() => {});

  // Seed description / excerpt when the catalog has one.
  if (match.description) {
    await fetch(`${WP_URL}/wp-json/culture/v1/directory/${postId}/enrich`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_SECRET}` },
      body: JSON.stringify({ content: match.description, excerpt: match.description }),
      cache: "no-store",
    }).catch(() => {});
  }
}
