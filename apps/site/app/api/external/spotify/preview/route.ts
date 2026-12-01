import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Lazily resolves a 30s preview clip for an album via iTunes Lookup API.
// Called only when the user actually selects a search result.
// albumId is in the form "itunes:<collectionId>" (set by the search route).
// iTunes preview_url availability varies by track/region — can return null.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const albumId = searchParams.get("albumId")?.trim() ?? "";
  if (!albumId) return NextResponse.json({ previewUrl: null });

  // Strip the "itunes:" prefix; handle both collection IDs and track IDs.
  // "itunes:track:<trackId>" — individual track result from song search
  // "itunes:<collectionId>"  — album/EP/single-as-collection
  const isTrack = albumId.startsWith("itunes:track:");
  const rawId = isTrack
    ? albumId.slice("itunes:track:".length)
    : albumId.startsWith("itunes:")
      ? albumId.slice("itunes:".length)
      : albumId;

  if (!rawId || !/^\d+$/.test(rawId)) {
    return NextResponse.json({ previewUrl: null });
  }

  // For individual tracks the preview URL is already embedded in the search
  // result; this lookup is a fallback for cases where it wasn't set.
  const params = isTrack
    ? new URLSearchParams({ id: rawId, entity: "song", limit: "1" })
    : new URLSearchParams({ id: rawId, entity: "song", limit: "1" });

  const res = await fetch(`https://itunes.apple.com/lookup?${params}`, {
    next: { revalidate: 3600 },
  }).catch((e) => {
    console.error("[itunes-preview] lookup threw:", e instanceof Error ? e.message : e);
    return null;
  });

  if (!res || !res.ok) return NextResponse.json({ previewUrl: null });

  const data = await res.json().catch(() => null);
  const results: any[] = Array.isArray(data?.results) ? data.results : [];
  // For a track lookup, results[0] is the track itself; for a collection
  // lookup, the first track is the second result (wrapperType: "track").
  const track = isTrack
    ? results[0]
    : results.find((r) => r.wrapperType === "track");
  const previewUrl = track?.previewUrl ?? null;

  return NextResponse.json({ previewUrl });
}
