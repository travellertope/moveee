import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import MemberPageClient from "./MemberPageClient";
import "../../connect-member.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "My Account | Moveee" },
};

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

async function fetchLiveStats(userId: string) {
  const secret = process.env.CULTURE_API_SECRET ?? "";
  try {
    const res = await fetch(`${WP_URL}/wp-json/culture/v1/user/profile?user_id=${userId}`, {
      headers: { Authorization: `Bearer ${secret}` },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

export default async function MemberPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login?callbackUrl=/member");

  const user = session.user as any;
  const isPatron = user.tier === "patron";

  const live = await fetchLiveStats(String(user.id));
  const liveCredits               = live?.credits                ?? user.credits               ?? 0;
  const liveReputation            = live?.reputation             ?? user.reputation             ?? user.points ?? 0;
  const liveReputationTier        = live?.reputation_tier        ?? user.reputationTier         ?? "member";
  const liveDailyCreditsRemaining = live?.daily_credits_remaining ?? user.dailyCreditsRemaining ?? 50;
  const liveBadges: string[]      = Array.isArray(live?.badges) ? live.badges : (user.badges ?? []);
  const referralUrl = user.referralCode
    ? `https://themoveee.com/register?ref=${user.referralCode}`
    : null;

  return (
    <MemberPageClient
      userName={user.name ?? ""}
      userEmail={user.email ?? ""}
      username={user.username}
      isPatron={isPatron}
      hasPasskey={!!user.hasPasskey}
      creditsEscrowed={user.creditsEscrowed ?? 0}
      liveCredits={liveCredits}
      liveReputation={liveReputation}
      liveReputationTier={liveReputationTier}
      liveDailyCreditsRemaining={liveDailyCreditsRemaining}
      liveBadges={liveBadges}
      referralCount={user.referralCount ?? 0}
      referralUrl={referralUrl}
    />
  );
}
