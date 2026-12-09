import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SOURCES = [
  { key: "tmdb",          type: "film",  label: "Film"   },
  { key: "spotify",       type: "album", label: "Music"  },
  { key: "google_books",  type: "book",  label: "Books"  },
  { key: "google_places", type: "place", label: "Places" },
] as const;

// Max results per source kept intentionally small to avoid an overwhelming dropdown.
const PER_SOURCE_LIMIT = 4;

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);

  const origin = request.nextUrl.origin;
  const encoded = encodeURIComponent(q);

  const fetches = await Promise.allSettled(
    SOURCES.map(({ key }) =>
      fetch(`${origin}/api/external/${key}/search?q=${encoded}`).then((r) =>
        r.ok ? r.json() : []
      ).catch(() => [])
    )
  );

  const combined: object[] = [];
  for (let i = 0; i < SOURCES.length; i++) {
    const { key, type, label } = SOURCES[i];
    const settled = fetches[i];
    const items: object[] = settled.status === "fulfilled" && Array.isArray(settled.value)
      ? settled.value
      : [];
    for (const item of items.slice(0, PER_SOURCE_LIMIT)) {
      combined.push({ ...item, _sourceKey: key, _sourceType: type, _sourceLabel: label });
    }
  }

  return NextResponse.json(combined);
}
