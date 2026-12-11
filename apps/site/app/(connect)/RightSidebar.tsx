import Link from "next/link";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const API_SECRET = process.env.CULTURE_API_SECRET ?? "";

const HUB_COLORS: Record<string, string> = {
  music:      "#10b981",
  fashion:    "#3b82f6",
  art:        "#a855f7",
  literature: "#f59e0b",
  film:       "#ef4444",
  food:       "#f97316",
  travel:     "#06b6d4",
  tech:       "#6366f1",
  sport:      "#84cc16",
  design:     "#ec4899",
  ideas:      "#14b8a6",
  beauty:     "#f43f5e",
  culture:    "#7a241c",
  politics:   "#8b5cf6",
  health:     "#22c55e",
  business:   "#f59e0b",
};

const FALLBACK_COLORS = [
  "#10b981", "#3b82f6", "#a855f7", "#f59e0b", "#ef4444",
  "#f97316", "#06b6d4", "#6366f1", "#84cc16", "#ec4899",
  "#14b8a6", "#f43f5e", "#8b5cf6", "#22c55e",
];

function hubColor(slug: string, index: number): string {
  return HUB_COLORS[slug] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

interface Hub { id: number; name: string; slug: string; }

async function fetchHubs(): Promise<Hub[]> {
  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/hub/discover?sort=popular&per_page=24`,
      { headers: { Authorization: `Bearer ${API_SECRET}` }, next: { revalidate: 900 } }
    );
    if (!res.ok) return [];
    return (await res.json())?.hubs ?? [];
  } catch {
    return [];
  }
}

export default async function RightSidebar() {
  const hubs = await fetchHubs();
  if (hubs.length === 0) return null;

  return (
    <aside className="cw-shell-aside">
      <div className="rsb-card">
        <div className="rsb-card-title">Explore Hubs</div>
        <div className="rsb-hub-cloud">
          {hubs.map((hub, i) => {
            const color = hubColor(hub.slug, i);
            return (
              <Link
                key={hub.id}
                href={`/hub/${hub.slug}`}
                className="rsb-hub-pill"
                style={{ "--hub-color": color } as React.CSSProperties}
              >
                #{hub.name.replace(/^#/, "")}
              </Link>
            );
          })}
        </div>
        <Link href="/hub" className="rsb-see-all">Browse all →</Link>
      </div>
    </aside>
  );
}
