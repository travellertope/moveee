import { NextRequest, NextResponse } from "next/server";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";

// Public browse endpoint — no user session required. Used by the /stoop
// marketing page so visitors can see real groups before signing in.
// Forwards q, city, country, sort, page, per_page to WP; status is locked
// to "active" so forming clusters never surface here.
export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams;
  const params = new URLSearchParams();
  params.set("status", "active");
  for (const key of ["q", "city", "country", "sort", "page", "per_page"]) {
    const v = src.get(key);
    if (v) params.set(key, v);
  }

  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/cluster/discover?${params}`,
      { headers: { Authorization: `Bearer ${API_SECRET}` }, next: { revalidate: 60 } }
    );
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.ok ? 200 : res.status });
  } catch {
    return NextResponse.json({ clusters: [], total: 0 }, { status: 200 });
  }
}
