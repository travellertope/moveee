import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import StoopPageContent from "./StoopPageContent";
import StoopSidebar from "./StoopSidebar";
import "../../../connect-stoop.css";
import "../../../pulse-layout.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const clusterId = Number(id);
  if (!clusterId || isNaN(clusterId)) return { title: "Stoop IRL | Moveee" };
  try {
    const r = await fetch(
      `${process.env.NEXT_PUBLIC_WP_URL}/wp-json/culture/v1/clusters/${clusterId}`,
      { cache: "no-store" }
    );
    const data = r.ok ? await r.json() : null;
    if (data?.name) {
      return {
        title: `${data.name} — Stoop IRL | Moveee`,
        description: `${data.name} is a Stoop IRL circle${data.city ? ` in ${data.city}` : ""} — an intimate weekly gathering on Moveee.`,
      };
    }
  } catch {}
  return { title: "Stoop IRL | Moveee" };
}

export default async function StoopPage({ params }: { params: Promise<{ id: string }> }) {
  const session = (await getServerSession(authOptions as any)) as any;
  const { id } = await params;

  if (!session?.user) {
    redirect(`/auth/sign-in?next=/stoop/${id}`);
  }

  const clusterId = Number(id);
  if (!clusterId || isNaN(clusterId)) {
    redirect("/stoop");
  }

  return (
    <div style={{ background: "#fff" }}>
      <div className="pulse-layout pulse-layout--feed">

        {/* Center — Stoop Detail */}
        <main className="pulse-timeline" style={{ paddingTop: 16 }}>
          <div className="pulse-timeline-inner">
            <StoopPageContent clusterId={clusterId} />
          </div>
        </main>

        {/* Right sidebar */}
        <aside className="pulse-sidebar-right">
          <StoopSidebar clusterId={clusterId} />
        </aside>

      </div>
    </div>
  );
}
