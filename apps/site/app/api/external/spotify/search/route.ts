import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Primary source: iTunes Search API (no key required).
// Fallback/supplement: Deezer Search API (no key required).
// Both run in parallel; iTunes results take priority and Deezer fills gaps.
//
// externalId prefixes:
//   "itunes:<collectionId>"    — iTunes album / EP / single-as-collection
//   "itunes:track:<trackId>"  — iTunes individual track
//   "deezer:album:<albumId>"  — Deezer album (iTunes had no match)
//   "deezer:track:<trackId>"  — Deezer track (iTunes had no match)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);

  const itunesParams = { term: q, limit: "8", media: "music" };

  const [itunesAlbumRes, itunesTrackRes, deezerAlbumRes, deezerTrackRes] = await Promise.allSettled([
    fetch(`https://itunes.apple.com/search?${new URLSearchParams({ ...itunesParams, entity: "album" })}`, { next: { revalidate: 3600 } }),
    fetch(`https://itunes.apple.com/search?${new URLSearchParams({ ...itunesParams, entity: "song" })}`, { next: { revalidate: 3600 } }),
    fetch(`https://api.deezer.com/search/album?q=${encodeURIComponent(q)}&limit=8`, { next: { revalidate: 3600 } }),
    fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=8`, { next: { revalidate: 3600 } }),
  ]);

  const albumData = itunesAlbumRes.status === "fulfilled" && itunesAlbumRes.value.ok
    ? await itunesAlbumRes.value.json().catch(() => null) : null;
  const trackData = itunesTrackRes.status === "fulfilled" && itunesTrackRes.value.ok
    ? await itunesTrackRes.value.json().catch(() => null) : null;
  const deezerAlbumData = deezerAlbumRes.status === "fulfilled" && deezerAlbumRes.value.ok
    ? await deezerAlbumRes.value.json().catch(() => null) : null;
  const deezerTrackData = deezerTrackRes.status === "fulfilled" && deezerTrackRes.value.ok
    ? await deezerTrackRes.value.json().catch(() => null) : null;

  const albumItems: any[] = Array.isArray(albumData?.results) ? albumData.results : [];
  const trackItems: any[] = Array.isArray(trackData?.results) ? trackData.results : [];
  const deezerAlbums: any[] = Array.isArray(deezerAlbumData?.data) ? deezerAlbumData.data : [];
  const deezerTracks: any[] = Array.isArray(deezerTrackData?.data) ? deezerTrackData.data : [];

  const seen = new Set<string>();

  // iTunes albums / EPs / singles-as-collections
  const itunesAlbumResults = albumItems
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

  // iTunes individual tracks
  const itunesTrackResults = trackItems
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

  // Deezer albums — only shown where iTunes had no match for this title+artist
  const deezerAlbumResults = deezerAlbums
    .filter((a) => a?.id && a?.title && a?.artist?.name)
    .map((a) => {
      const year = a.release_date ? String(a.release_date).slice(0, 4) : undefined;
      const infobox: Record<string, string> = {};
      if (year) infobox.year = year;
      if (a.nb_tracks) infobox.tracks = String(a.nb_tracks);
      return {
        externalId: `deezer:album:${a.id}`,
        title: a.title as string,
        about: a.artist.name as string,
        year,
        coverUrl: (a.cover_xl ?? a.cover_big ?? null) as string | null,
        infobox: Object.keys(infobox).length ? infobox : undefined,
      };
    })
    .filter((r) => {
      const key = `${r.title}||${r.about}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  // Deezer tracks — only shown where iTunes had no match
  const deezerTrackResults = deezerTracks
    .filter((t) => t?.id && t?.title && t?.artist?.name)
    .map((t) => {
      const year = t.album?.release_date ? String(t.album.release_date).slice(0, 4) : undefined;
      const infobox: Record<string, string> = {};
      if (year) infobox.year = year;
      if (t.album?.title) infobox.from = t.album.title as string;
      return {
        externalId: `deezer:track:${t.id}`,
        title: t.title as string,
        about: t.artist.name as string,
        year,
        coverUrl: (t.album?.cover_xl ?? t.album?.cover_big ?? null) as string | null,
        infobox: Object.keys(infobox).length ? infobox : undefined,
      };
    })
    .filter((r) => {
      const key = `${r.title}||${r.about}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  return NextResponse.json([
    ...itunesAlbumResults,
    ...itunesTrackResults,
    ...deezerAlbumResults,
    ...deezerTrackResults,
  ].slice(0, 12));
}
