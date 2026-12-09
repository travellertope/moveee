import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import StoopPageContent from "./StoopPageContent";
import StoopSidebar from "./StoopSidebar";
import "../../../connect-stoop.css";
import "../../../pulse-layout.css";

export const dynamic = "force-dynamic";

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
    <div style={{ background: "var(--feed-bg, #f7f8fb)" }}>
      <div className="pulse-layout pulse-layout--feed">

        {/* Center — Stoop Detail */}
        <main className="pulse-timeline">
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
