import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getWPData, GET_JOURNEYS } from "@/lib/wp";
import DashboardClient from "./DashboardClient";
import "./origins-dashboard.css";

export const dynamic = "force-dynamic";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";

async function wpFetch(path: string) {
  const res = await fetch(`${WP_URL}/wp-json/culture/v1/${path}`, {
    headers: { Authorization: `Bearer ${API_SECRET}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return res.json();
}

export default async function OriginsDashboard() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?redirect=/origins/dashboard");

  const userId = parseInt((session.user as { id?: string }).id ?? "0", 10) || 0;
  const displayName = session.user.name ?? session.user.email ?? "Member";
  const initials = displayName
    .split(" ")
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? "")
    .join("");

  const [walletData, bookingsData, ledgerData, toursData] = await Promise.all([
    wpFetch(`origins/wallet?user_id=${userId}`),
    wpFetch(`origins/bookings?user_id=${userId}`),
    wpFetch(`origins/wallet/history?user_id=${userId}&per_page=10`),
    getWPData(GET_JOURNEYS, { first: 12 }).catch(() => null),
  ]);

  // Not an Origins member at all — send them to the join page.
  if (!walletData) redirect("/origins");

  const tours = (toursData?.cultureJourneys?.nodes ?? []).map((t: Record<string, unknown>) => ({
    id: String(t.id ?? t.databaseId),
    title: String(t.title ?? ""),
    slug: String(t.slug ?? ""),
    journeyPrice: t.journeyPrice ? String(t.journeyPrice) : undefined,
    journeyDates: t.journeyDates ? String(t.journeyDates) : undefined,
    journeyLocation: t.journeyLocation ? String(t.journeyLocation) : undefined,
    journeyPlanner:
      Array.isArray(t.journeyHosts) && (t.journeyHosts as Array<{ hostName?: string }>)[0]?.hostName
        ? String((t.journeyHosts as Array<{ hostName?: string }>)[0].hostName)
        : undefined,
    featuredImage: t.featuredImage as { node?: { sourceUrl?: string } } | undefined,
  }));

  return (
    <DashboardClient
      userId={userId}
      displayName={displayName}
      initials={initials || "M"}
      wallet={walletData ?? null}
      bookings={bookingsData?.bookings ?? []}
      ledger={ledgerData?.entries ?? []}
      tours={tours}
    />
  );
}
