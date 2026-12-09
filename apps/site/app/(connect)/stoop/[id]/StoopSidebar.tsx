"use client";

import { useState, useEffect } from "react";

interface Cluster {
  id: number;
  name: string;
  city: string;
  street: string;
  capacity: number;
  memberCount: number;
  meetingDay: string;
  meetingTime: string;
  hostName?: string;
  tags?: string[];
}

interface Gathering {
  id: string;
  date: string;
  isoDate: string;
  title: string;
  rsvp: "attending" | "declined" | null;
  attendingCount?: number;
}

const DAY_INDEX: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
  thursday: 4, friday: 5, saturday: 6,
};

function nextOccurrence(meetingDay: string, meetingTime: string): { label: string; iso: string; dayName: string; dayAbbr: string } | null {
  const dayIdx = DAY_INDEX[meetingDay.toLowerCase()];
  if (dayIdx === undefined) return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  for (let tries = 0; tries < 10; tries++) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === dayIdx) {
      return {
        label: d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
        iso: d.toISOString().split("T")[0],
        dayName: d.toLocaleDateString("en-US", { weekday: "long" }),
        dayAbbr: d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(),
      };
    }
  }
  return null;
}

function SeatDots({ total, filled, hostInitials }: { total: number; filled: number; hostInitials: string }) {
  const count = Math.min(total, 24);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8 }}>
      {Array.from({ length: count }, (_, i) => {
        if (i === 0) {
          return (
            <div key={i} style={{ height: 28, borderRadius: 12, background: "#162C46", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700 }} title="Host">
              {hostInitials}
            </div>
          );
        }
        if (i < filled) {
          return (
            <div key={i} style={{ height: 28, borderRadius: 12, background: "var(--ochre, #7a241c)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700 }}>
              ●
            </div>
          );
        }
        return (
          <div key={i} style={{ height: 28, borderRadius: 12, background: "var(--paper, #f3ece0)", border: "1px dashed #d6d3d1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#a8a29e" }}>
            •
          </div>
        );
      })}
    </div>
  );
}

export default function StoopSidebar({ clusterId }: { clusterId: number }) {
  const [cluster, setCluster] = useState<Cluster | null>(null);
  const [nextMeetup, setNextMeetup] = useState<Gathering | null>(null);
  const [rsvped, setRsvped] = useState(false);
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/cluster/${clusterId}`, { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        setCluster(data);
        fetch(`/api/cluster/${clusterId}/agenda`, { cache: "no-store" })
          .then(r => r.ok ? r.json() : { gatherings: [] })
          .then(agenda => {
            if (agenda.gatherings?.length > 0) {
              const g = agenda.gatherings[0];
              setNextMeetup({
                id: g.id ?? g.isoDate ?? String(g.date),
                date: g.date_label ?? g.date,
                isoDate: g.iso_date ?? g.isoDate ?? "",
                title: g.title ?? "Weekly Gathering",
                rsvp: g.rsvp ?? null,
                attendingCount: g.attending_count ?? 0,
              });
              if (g.rsvp === "attending") setRsvped(true);
            } else if (data.meetingDay) {
              const occ = nextOccurrence(data.meetingDay, data.meetingTime);
              if (occ) setNextMeetup({ id: occ.iso, date: occ.label + (data.meetingTime ? ` · ${data.meetingTime}` : ""), isoDate: occ.iso, title: "Weekly Gathering", rsvp: null });
            }
          })
          .catch(() => {
            if (data.meetingDay) {
              const occ = nextOccurrence(data.meetingDay, data.meetingTime);
              if (occ) setNextMeetup({ id: occ.iso, date: occ.label + (data.meetingTime ? ` · ${data.meetingTime}` : ""), isoDate: occ.iso, title: "Weekly Gathering", rsvp: null });
            }
          });
      })
      .catch(() => {});
  }, [clusterId]);

  async function handleRsvp() {
    if (!nextMeetup || rsvpLoading) return;
    setRsvpLoading(true);
    const next = rsvped ? null : "attending";
    try {
      await fetch(`/api/cluster/${clusterId}/agenda`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gathering_id: nextMeetup.id, rsvp: next }),
      });
      setRsvped(!rsvped);
    } catch {}
    setRsvpLoading(false);
  }

  function handleCopyLink() {
    const url = `${window.location.origin}/stoop/${clusterId}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }

  const card: React.CSSProperties = {
    background: "#fff",
    borderRadius: 24,
    border: "1px solid rgba(21,20,18,0.1)",
    padding: 20,
    boxShadow: "0 1px 4px rgba(21,20,18,0.06)",
    marginBottom: 16,
  };

  if (!cluster) return (
    <div style={card}>
      <div style={{ height: 80, background: "var(--paper, #f3ece0)", borderRadius: 12 }} />
    </div>
  );

  const spotsLeft = cluster.capacity > 0 ? Math.max(0, cluster.capacity - cluster.memberCount) : null;
  const nextOcc = cluster.meetingDay ? nextOccurrence(cluster.meetingDay, cluster.meetingTime) : null;
  const nextDateLabel = nextMeetup?.isoDate
    ? new Date(nextMeetup.isoDate + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
    : (nextOcc?.label ?? null);
  const dayBadge = nextOcc
    ? `${nextOcc.dayAbbr}${cluster.meetingTime ? ` · ${cluster.meetingTime}` : ""}`
    : null;
  const hostInitials = cluster.hostName
    ? cluster.hostName.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase()
    : cluster.name.charAt(0).toUpperCase();

  return (
    <>
      {/* Next Meetup card */}
      {(nextDateLabel || cluster.meetingDay) && (
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)" }}>Next Meetup</span>
            {dayBadge && (
              <span style={{ fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: 10, fontWeight: 700, color: "var(--ochre, #7a241c)", background: "rgba(122,36,28,0.08)", padding: "2px 8px", borderRadius: 9999 }}>
                {dayBadge}
              </span>
            )}
          </div>

          <div style={{ padding: 12, borderRadius: 16, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.05)", marginBottom: 14, display: "flex", flexDirection: "column", gap: 6 }}>
            {nextDateLabel && (
              <div style={{ fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 14, color: "var(--ink)" }}>
                {nextDateLabel}
              </div>
            )}
            {cluster.city && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#57534e" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ochre, #7a241c)" strokeWidth="2.5" aria-hidden="true">
                  <path d="M12 22s8-7.58 8-13A8 8 0 1 0 4 9c0 5.42 8 13 8 13Z"/>
                  <circle cx="12" cy="9" r="2.5"/>
                </svg>
                {[cluster.street, cluster.city].filter(Boolean).join(", ")}
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#57534e" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" aria-hidden="true">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              +25 Moveee IRL Rewards
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" onClick={handleRsvp} disabled={rsvpLoading}
              style={{ flex: 1, padding: "10px 16px", borderRadius: 9999, background: rsvped ? "#15803d" : "var(--ochre, #7a241c)", color: "#fff", fontSize: 12, fontWeight: 800, border: "none", cursor: rsvpLoading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              {rsvped ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                  Going Wednesday
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  RSVP Going
                </>
              )}
            </button>
            <button type="button"
              onClick={() => {
                const cal = `https://www.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(cluster.name)}&location=${encodeURIComponent(cluster.city || "")}`;
                window.open(cal, "_blank");
              }}
              style={{ padding: 10, borderRadius: 9999, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.1)", color: "var(--ink)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              title="Add to Calendar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
                <line x1="12" y1="14" x2="12" y2="18"/>
                <line x1="10" y1="16" x2="14" y2="16"/>
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Circle Capacity card */}
      {cluster.capacity > 0 && (
        <div style={card}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)" }}>Circle Capacity</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ochre, #7a241c)" }}>
              {spotsLeft !== null ? `${spotsLeft} spot${spotsLeft !== 1 ? "s" : ""} left` : `${cluster.memberCount} joined`}
            </span>
          </div>

          <SeatDots total={cluster.capacity} filled={cluster.memberCount} hostInitials={hostInitials} />

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#a8a29e", marginTop: 8 }}>
            <span>{cluster.memberCount} seat{cluster.memberCount !== 1 ? "s" : ""} claimed</span>
            <span>{cluster.capacity} max</span>
          </div>

          {cluster.tags && cluster.tags.length > 0 && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid #f5f5f4" }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)", marginBottom: 8 }}>Stoop Vibe & Focus</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {cluster.tags.map(tag => (
                  <span key={tag} style={{ padding: "4px 10px", borderRadius: 9999, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.1)", fontSize: 11, fontWeight: 600, color: "#57534e" }}>{tag}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Invite link card */}
      <div style={card}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)", marginBottom: 6 }}>Invite to Stoop</div>
        <p style={{ margin: "0 0 10px", fontSize: 11, color: "#78716c", lineHeight: 1.5 }}>
          {cluster.city ? `Know someone in ${cluster.city} who loves books, film, or music?` : "Know someone who'd love this?"} Share the direct stoop link.
        </p>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 6px 6px 12px", borderRadius: 16, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.1)" }}>
          <span style={{ fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: 11, color: "#57534e", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" as const }}>
            themoveee.com/stoop/{clusterId}
          </span>
          <button type="button" onClick={handleCopyLink}
            style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", borderRadius: 12, background: copied ? "#15803d" : "var(--ink, #14110d)", color: "#fff", fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer", flexShrink: 0, transition: "background 0.15s" }}>
            {copied ? (
              <>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                Copied!
              </>
            ) : (
              <>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ padding: "4px 8px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#a8a29e" }}>
        <span>© {new Date().getFullYear()} Moveee. All Rights Reserved.</span>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <a href="/guidelines" style={{ color: "inherit", textDecoration: "none" }}>Guidelines</a>
          <a href="/privacy" style={{ color: "inherit", textDecoration: "none" }}>Privacy</a>
          <a href="/terms" style={{ color: "inherit", textDecoration: "none" }}>Terms</a>
        </div>
      </footer>
    </>
  );
}
