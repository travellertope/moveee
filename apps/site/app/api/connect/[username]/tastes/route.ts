import { NextRequest, NextResponse } from "next/server";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;

  const profileRes = await fetch(
    `${WP_URL}/wp-json/culture/v1/member/${encodeURIComponent(username)}`,
    { cache: "no-store" }
  );
  if (!profileRes.ok) {
    return NextResponse.json({ books: [], music: [], film: [], food: [], places: [] });
  }
  const profile = await profileRes.json();

  const tastesRes = await fetch(
    `${WP_URL}/wp-json/culture/v1/user/tastes?user_id=${profile.id}&per_type=20`,
    { cache: "no-store" }
  );
  if (!tastesRes.ok) {
    return NextResponse.json({ books: [], music: [], film: [], food: [], places: [] });
  }
  return NextResponse.json(await tastesRes.json());
}
