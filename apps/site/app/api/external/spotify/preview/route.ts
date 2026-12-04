import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Lazily resolves a 30s preview clip for a music result.
// Called only when the user actually selects a search result.
//
// Supported albumId prefixes:
//   "itunes:<collectionId>"    — look up the album's first track on iTunes
//   "itunes:track:<trackId>"  — look up the track directly on iTunes
//   "deezer:album:<albumId>"  — fetch the album's first track on Deezer
//   "deezer:track:<trackId>"  — fetch the track directly on Deezer
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const albumId = searchParams.get("albumId")?.trim() ?? "";
  if (!albumId) return NextResponse.json({ previewUrl: null });

  // --- Deezer track ---
  if (albumId.startsWith("deezer:track:")) {
    const trackId = albumId.slice("deezer:track:".length);
    if (!trackId) return NextResponse.json({ previewUrl: null });
    const res = await fetch(`https://api.deezer.com/track/${encodeURIComponent(trackId)}`, {
      next: { revalidate: 3600 },
    }).catch(() => null);
    if (!res || !res.ok) return NextResponse.json({ previewUrl: null });
    const data = await res.json().catch(() => null);
    return NextResponse.json({ previewUrl: data?.preview ?? null });
  }

  // --- Deezer album: return first track's preview ---
  if (albumId.startsWith("deezer:album:")) {
    const deezerAlbumId = albumId.slice("deezer:album:".length);
    if (!deezerAlbumId) return NextResponse.json({ previewUrl: null });
    const res = await fetch(`https://api.deezer.com/album/${encodeURIComponent(deezerAlbumId)}/tracks?limit=1`, {
      next: { revalidate: 3600 },
    }).catch(() => null);
    if (!res || !res.ok) return NextResponse.json({ previewUrl: null });
    const data = await res.json().catch(() => null);
    const track = Array.isArray(data?.data) ? data.data[0] : null;
    return NextResponse.json({ previewUrl: track?.preview ?? null });
  }

  // --- iTunes ---
  const isTrack = albumId.startsWith("itunes:track:");
  const rawId = isTrack
    ? albumId.slice("itunes:track:".length)
    : albumId.startsWith("itunes:")
      ? albumId.slice("itunes:".length)
      : albumId;

  if (!rawId || !/^\d+$/.test(rawId)) {
    return NextResponse.json({ previewUrl: null });
  }

  const params = new URLSearchParams({ id: rawId, entity: "song", limit: "1" });
  const res = await fetch(`https://itunes.apple.com/lookup?${params}`, {
    next: { revalidate: 3600 },
  }).catch((e) => {
    console.error("[itunes-preview] lookup threw:", e instanceof Error ? e.message : e);
    return null;
  });

  if (!res || !res.ok) return NextResponse.json({ previewUrl: null });

  const data = await res.json().catch(() => null);
  const results: any[] = Array.isArray(data?.results) ? data.results : [];
  const track = isTrack
    ? results[0]
    : results.find((r) => r.wrapperType === "track");
  return NextResponse.json({ previewUrl: track?.previewUrl ?? null });
}
