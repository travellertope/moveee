import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Uses the iTunes Search API — no API key required.
// Searches both albums/EPs/singles (entity=album) AND individual tracks
// (entity=song) in parallel, so a search for "Espresso" finds both the
// standalone single and any album track by that name.
// externalId prefixes:
//   "itunes:<collectionId>"       — album / EP / single-as-collection
//   "itunes:track:<trackId>"      — individual track result
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);

  const baseParams = { term: q, limit: "8", media: "music" };

  const [albumRes, trackRes] = await Promise.allSettled([
    fetch(`https://itunes.apple.com/search?${new URLSearchParams({ ...baseParams, entity: "album" })}`, {
      next: { revalidate: 3600 },
    }),
    fetch(`https://itunes.apple.com/search?${new URLSearchParams({ ...baseParams, entity: "song" })}`, {
      next: { revalidate: 3600 },
    }),
  ]);

  const toItems = (res: PromiseSettledResult<Response>): any[] => {
    if (res.status !== "fulfilled" || !res.value.ok) return [];
    // We can't await here, handled below
    return [];
  };

  const albumData = albumRes.status === "fulfilled" && albumRes.value.ok
    ? await albumRes.value.json().catch(() => null) : null;
  const trackData = trackRes.status === "fulfilled" && trackRes.value.ok
    ? await trackRes.value.json().catch(() => null) : null;

  const albumItems: any[] = Array.isArray(albumData?.results) ? albumData.results : [];
  const trackItems: any[] = Array.isArray(trackData?.results) ? trackData.results : [];

  const seen = new Set<string>();

  // Albums / EPs / singles-as-collections first
  const albumResults = albumItems
    .filter((a) => a?.collectionId && a?.collectionName)
    .map((a) => {
      const year = a.releaseDate ? String(a.releaseDate).slice(0, 4) : undefined;
      const infobox: Record<string, string> = {};
      if (year) infobox.year = year;
      if (a.trackCount) infobox.tracks = String(a.trackCount);
      if (a.primaryGenreName) infobox.genre = String(a.primaryGenreName);
      return {
        externalId: `itunes:${a.collectionId}`,
        title: a.collectionName as string,
        about: a.artistName as string | undefined,
        year,
        coverUrl: a.artworkUrl100
          ? String(a.artworkUrl100).replace("100x100bb", "600x600bb")
          : null,
        infobox: Object.keys(infobox).length ? infobox : undefined,
      };
    })
    .filter((r) => {
      const key = `${r.title}||${r.about}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  // Individual track results — only add tracks not already represented by an
  // album result with the same title+artist (avoids showing "Espresso" twice
  // when it's both a 1-track single-album and a song result).
  const trackResults = trackItems
    .filter((t) => t?.trackId && t?.trackName)
    .map((t) => {
      const year = t.releaseDate ? String(t.releaseDate).slice(0, 4) : undefined;
      const infobox: Record<string, string> = {};
      if (year) infobox.year = year;
      if (t.collectionName) infobox.from = t.collectionName as string;
      if (t.primaryGenreName) infobox.genre = String(t.primaryGenreName);
      return {
        externalId: `itunes:track:${t.trackId}`,
        title: t.trackName as string,
        about: t.artistName as string | undefined,
        year,
        coverUrl: t.artworkUrl100
          ? String(t.artworkUrl100).replace("100x100bb", "600x600bb")
          : null,
        previewUrl: t.previewUrl ?? null,
        infobox: Object.keys(infobox).length ? infobox : undefined,
      };
    })
    .filter((r) => {
      const key = `${r.title}||${r.about}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return NextResponse.json([...albumResults, ...trackResults].slice(0, 10));
}
