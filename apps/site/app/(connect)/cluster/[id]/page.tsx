import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import ClusterManagePanel from "./ClusterManagePanel";
import "../../../connect-stoop.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const res = await fetch(`${WP_URL}/wp-json/culture/v1/cluster/${id}`, {
      headers: { Authorization: `Bearer ${API_SECRET}` },
      cache: "no-store",
    });
    if (res.ok) {
      const cluster = await res.json();
      if (cluster?.name) {
        return { title: { absolute: `${cluster.name} | Stoop | Moveee` } };
      }
    }
  } catch {}
  return { title: { absolute: "Stoop | Moveee" } };
}

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";

interface Cluster {
  id: number;
  name: string;
  city: string;
  street: string;
  country: string;
  status: string;
  hostId: number;
  hostName: string;
  hostMechanism: string;
  memberCount: number;
  capacity: number;
  meetingDay: string;
  meetingTime: string;
  locationNote: string;
  venueType: string;
  accessible: boolean;
}

interface ClusterElectionStatus {
  open: boolean;
  openUntil: string | null;
  candidates: { id: number; name: string; voteCount: number }[];
  myVote: number | null;
  totalVotes: number;
}

interface ClusterMember {
  id: number;
  username?: string;
  name: string;
  avatarUrl: string;
  role: string;
  joinedAt: string;
}

async function fetchCluster(id: string): Promise<Cluster | null> {
  try {
    const res = await fetch(`${WP_URL}/wp-json/culture/v1/cluster/${id}`, {
      headers: { Authorization: `Bearer ${API_SECRET}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function fetchStatus(id: string, userId: number) {
  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/cluster/${id}/status?user_id=${userId}`,
      { headers: { Authorization: `Bearer ${API_SECRET}` }, cache: "no-store" }
    );
    if (!res.ok) return { isMember: false, role: null, joinedAt: null };
    return await res.json();
  } catch { return { isMember: false, role: null, joinedAt: null }; }
}

async function fetchElection(id: string, userId: number): Promise<ClusterElectionStatus | null> {
  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/cluster/${id}/election?user_id=${userId}`,
      { headers: { Authorization: `Bearer ${API_SECRET}` }, cache: "no-store" }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

async function fetchMembers(id: string): Promise<ClusterMember[]> {
  try {
    const res = await fetch(`${WP_URL}/wp-json/culture/v1/cluster/${id}/members`, {
      headers: { Authorization: `Bearer ${API_SECRET}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data?.members ?? [];
  } catch { return []; }
}

export default async function ClusterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) redirect(`/auth/sign-in?next=/cluster/${id}`);

  const cluster = await fetchCluster(id);
  if (!cluster) {
    return (
      <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", padding: 32 }}>
          <p style={{ color: "var(--mute)", marginBottom: 16 }}>This Stoop doesn&apos;t exist or has been removed.</p>
          <Link href="/stoop" style={{ color: "var(--ochre)", textDecoration: "none", fontWeight: 700 }}>← Back to Stoops</Link>
        </div>
      </div>
    );
  }

  const isHost = cluster.hostId === Number(session.user.id);
  if (!isHost) redirect(`/stoop/${id}`);

  const validTabs = ["overview", "checkin", "members", "election"];
  const initialTab = validTabs.includes(tabParam ?? "") ? (tabParam as string) : "overview";

  const [election, members] = await Promise.all([
    cluster.status === "active"
      ? fetchElection(id, Number(session.user.id))
      : Promise.resolve(null),
    fetchMembers(id),
  ]);

  return (
    <ClusterManagePanel
      cluster={cluster}
      members={members}
      election={election}
      userId={Number(session.user.id)}
      initialTab={initialTab}
    />
  );
}
