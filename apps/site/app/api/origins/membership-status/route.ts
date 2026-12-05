import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ tier: null });
  const userId = (session.user as any).id;
  if (!userId) return NextResponse.json({ tier: null });

  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/origins/membership-status?user_id=${userId}`,
      {
        headers: { Authorization: `Bearer ${API_SECRET}` },
        cache: "no-store",
      }
    );
    if (!res.ok) return NextResponse.json({ tier: null });
    const data = await res.json();
    return NextResponse.json({ tier: data?.tier ?? null });
  } catch {
    return NextResponse.json({ tier: null });
  }
}
