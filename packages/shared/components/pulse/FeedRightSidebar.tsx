"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Flame } from "lucide-react";

const HUB_SLUGS: Record<string, string> = {
  Music: "music", Fashion: "fashion", Art: "art", Film: "film", Food: "food",
  Sport: "sport", Travel: "travel", Ideas: "ideas", Literature: "literature",
  Design: "design", Tech: "tech",
};

const HUB_COLORS: Record<string, string> = {
  music: "#10b981", fashion: "#3b82f6", art: "#a855f7", literature: "#f59e0b",
  film: "#ef4444", food: "#f97316", travel: "#06b6d4", tech: "#6366f1",
  sport: "#84cc16", design: "#ec4899", ideas: "#14b8a6", beauty: "#f43f5e",
  culture: "#7a241c", politics: "#8b5cf6", health: "#22c55e", business: "#f59e0b",
};
const FALLBACK_COLORS = ["#10b981","#3b82f6","#a855f7","#f59e0b","#ef4444","#f97316","#06b6d4","#6366f1"];
function hubColor(slug: string, idx: number): string {
  return HUB_COLORS[slug] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length];
}

const TYPE_LABEL: Record<string, string> = {
  film: "Film", "tv-series": "TV", music: "Music", book: "Book",
  place: "Place", food: "Food", art: "Art", game: "Game",
  person: "Person", artwork: "Art", genre: "Genre",
};

interface DirectoryEntry {
  id: number;
  title: string;
  slug: string;
  type: string;
  reviewCount: number;
}

export default function FeedRightSidebar() {
  const [trending, setTrending] = useState<DirectoryEntry[]>([]);
  const [trendingLabel, setTrendingLabel] = useState("Trending Now");

  useEffect(() => {
    fetch("/api/directory/browse?sort=trending&per_page=3")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const entries = data?.entries ?? [];
        if (entries.length > 0) { setTrending(entries); return; }
        return fetch("/api/directory/browse?sort=recent&per_page=3")
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            setTrending(d?.entries ?? []);
            setTrendingLabel("New in the Directory");
          });
      })
      .catch(() => {});
  }, []);

  return (
    <>
      {trending.length > 0 && (
        <div className="pf-sidebar-section">
          <div className="pf-section-header">
            <div className="pf-section-title-row">
              <span className="pf-section-icon"><Flame size={15} strokeWidth={2} /></span>
              <h3 className="pf-section-title">{trendingLabel}</h3>
            </div>
          </div>
          {trending.map((entry, i) => (
            <Link key={entry.id} href={`/directory/${entry.slug}`} className="pf-trending-card">
              <span className="pf-trending-rank">{i + 1}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p className="pf-trending-name">{entry.title}</p>
                <div className="pf-trending-foot">
                  {TYPE_LABEL[entry.type] && (
                    <span className="pf-trending-type">{TYPE_LABEL[entry.type]}</span>
                  )}
                  {entry.reviewCount > 0 && (
                    <span className="pf-trending-meta">{entry.reviewCount} post{entry.reviewCount !== 1 ? "s" : ""}</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="pf-sidebar-section">
        <div className="pf-section-header">
          <div className="pf-section-title-row">
            <h3 className="pf-section-title">Explore Hubs</h3>
          </div>
        </div>
        <div className="rsb-hub-cloud">
          {Object.entries(HUB_SLUGS).map(([name, slug], idx) => (
            <Link key={slug} href={`/hub/${slug}`} className="rsb-hub-pill"
              style={{ "--hub-color": hubColor(slug, idx) } as React.CSSProperties}>
              #{name}
            </Link>
          ))}
        </div>
      </div>

      <div style={{ marginTop: "2rem", paddingTop: "1rem", borderTop: "1px solid var(--rule, #e8e2d8)" }}>
        <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--mute)", lineHeight: 1.7 }}>
          © {new Date().getFullYear()} The Moveee. All Rights Reserved.
          <br />
          <Link href="https://themoveee.com/legal/terms" style={{ color: "inherit" }}>Terms</Link>
          {" · "}
          <Link href="https://themoveee.com/legal/privacy" style={{ color: "inherit" }}>Privacy</Link>
        </p>
      </div>
    </>
  );
}
