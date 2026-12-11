"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import dynamic from "next/dynamic";

const StoopChatterBox = dynamic(() => import("../pulse/StoopChatterBox"), { ssr: false });

// ── Helpers ───────────────────────────────────────────────────────────────────

const VENUE_LABEL: Record<string, string> = {
  home: "Home", cafe: "Café", coworking: "Coworking", other: "Venue",
};

function capitalize(s: string) {
  return s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const DAY_INDEX: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3,
  thursday: 4, friday: 5, saturday: 6,
};

// ── Gatherings ────────────────────────────────────────────────────────────────

interface Gathering {
  id: string;
  date: string;
  isoDate: string;
  title: string;
  rsvp: "attending" | "declined" | null;
  attendingCount?: number;
}

function nextOccurrences(meetingDay: string, meetingTime: string, count = 3): Gathering[] {
  const dayIdx = DAY_INDEX[meetingDay.toLowerCase()];
  if (dayIdx === undefined) return [];
  const out: Gathering[] = [];
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  for (let tries = 0; tries < 60 && out.length < count; tries++) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === dayIdx) {
      const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      const iso = d.toISOString().split("T")[0];
      out.push({ id: iso, date: label + (meetingTime ? ` · ${meetingTime}` : ""), isoDate: iso, title: "Weekly Gathering", rsvp: null });
    }
  }
  return out;
}

function StoopGatheringsSection({ clusterId, meetingDay, meetingTime, isMember, isHost }: {
  clusterId: number; meetingDay: string; meetingTime: string; isMember: boolean; isHost: boolean;
}) {
  const [gatherings, setGatherings] = useState<Gathering[]>([]);
  const [rsvpState, setRsvpState] = useState<Record<string, "attending" | "declined">>({});
  const [rsvpLoading, setRsvpLoading] = useState<Record<string, boolean>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [addDate, setAddDate] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [addDesc, setAddDesc] = useState("");
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState("");
  const todayIso = new Date().toISOString().split("T")[0];

  function loadAgenda() {
    fetch(`/api/cluster/${clusterId}/agenda`, { cache: "no-store" })
      .then(res => res.ok ? res.json() : { gatherings: [] })
      .then(data => {
        if (data.gatherings?.length > 0) {
          const mapped = data.gatherings.map((g: any) => ({
            id: g.id ?? g.isoDate ?? String(g.date),
            date: g.date_label ?? g.date,
            isoDate: g.iso_date ?? g.isoDate ?? "",
            title: g.title ?? "Weekly Gathering",
            rsvp: g.rsvp ?? null,
            attendingCount: g.attending_count ?? 0,
          }));
          setGatherings(mapped);
          const init: Record<string, "attending" | "declined"> = {};
          data.gatherings.forEach((g: any) => { if (g.rsvp) init[g.id ?? g.isoDate] = g.rsvp; });
          setRsvpState(init);
        } else if (meetingDay) {
          setGatherings(nextOccurrences(meetingDay, meetingTime));
        }
      })
      .catch(() => { if (meetingDay) setGatherings(nextOccurrences(meetingDay, meetingTime)); });
  }

  useEffect(() => { loadAgenda(); }, [clusterId, meetingDay, meetingTime]);

  async function handleRsvp(gatheringId: string, status: "attending" | "declined") {
    const current = rsvpState[gatheringId];
    const next = current === status ? null : status;
    setRsvpState(prev => {
      const u = { ...prev };
      if (next === null) delete u[gatheringId]; else u[gatheringId] = next;
      return u;
    });
    setRsvpLoading(prev => ({ ...prev, [gatheringId]: true }));
    try {
      await fetch(`/api/cluster/${clusterId}/agenda`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gathering_id: gatheringId, rsvp: next }),
      });
    } catch {}
    setRsvpLoading(prev => ({ ...prev, [gatheringId]: false }));
  }

  async function handleAddGathering(e: React.FormEvent) {
    e.preventDefault();
    if (!addDate || !addTitle.trim()) return;
    setAddSaving(true); setAddError("");
    try {
      const res = await fetch(`/api/cluster/${clusterId}/agenda`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: addDate, title: addTitle.trim(), description: addDesc.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setAddError(err.message ?? "Could not save meetup.");
      } else {
        setShowAddForm(false); setAddDate(""); setAddTitle(""); setAddDesc("");
        loadAgenda();
      }
    } catch { setAddError("Network error — please try again."); }
    setAddSaving(false);
  }

  if (!meetingDay && gatherings.length === 0) {
    return (
      <div style={{ padding: "24px 0 8px", textAlign: "center", color: "var(--mute)", fontSize: "0.85rem" }}>
        No meetups scheduled yet.
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 20, color: "var(--ink)" }}>
          Upcoming Sessions
        </h2>
        {isHost && (
          <button type="button"
            style={{ fontSize: 12, fontWeight: 700, color: "var(--ochre, #7a241c)", background: "none", border: "none", cursor: "pointer" }}
            onClick={() => setShowAddForm(v => !v)}>
            {showAddForm ? "Cancel" : "+ Propose Meetup"}
          </button>
        )}
      </div>

      {showAddForm && (
        <form onSubmit={handleAddGathering}
          style={{ marginBottom: 16, padding: "14px 16px", background: "var(--paper, #f3ece0)", borderRadius: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <input type="date" value={addDate} min={todayIso} onChange={e => setAddDate(e.target.value)} required
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--rule, #e8e2d8)", fontSize: 13, fontFamily: "inherit", background: "#fff" }} />
          <input type="text" placeholder="Meetup title" value={addTitle} onChange={e => setAddTitle(e.target.value)} maxLength={120} required
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--rule, #e8e2d8)", fontSize: 13, fontFamily: "inherit", background: "#fff" }} />
          <input type="text" placeholder="Short description (optional)" value={addDesc} onChange={e => setAddDesc(e.target.value)} maxLength={280}
            style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid var(--rule, #e8e2d8)", fontSize: 13, fontFamily: "inherit", background: "#fff" }} />
          {addError && <p style={{ margin: 0, fontSize: 12, color: "var(--ochre, #7a241c)" }}>{addError}</p>}
          <button type="submit" disabled={addSaving}
            style={{ padding: "9px 16px", borderRadius: 9999, background: "var(--ochre, #7a241c)", color: "#fff", fontSize: 12, fontWeight: 700, border: "none", cursor: addSaving ? "not-allowed" : "pointer", opacity: addSaving ? 0.6 : 1 }}>
            {addSaving ? "Saving…" : "Save Meetup"}
          </button>
        </form>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {gatherings.map((g, idx) => {
          const myRsvp = rsvpState[g.id] ?? null;
          const busy = rsvpLoading[g.id];
          const isNext = idx === 0;
          const dateObj = g.isoDate ? new Date(g.isoDate + "T00:00:00") : null;
          return (
            <div key={g.id}
              style={{ padding: 16, borderRadius: 16, background: isNext ? "var(--paper, #f3ece0)" : "#fff", border: "1px solid rgba(21,20,18,0.1)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14, minWidth: 0 }}>
                {/* Date block */}
                <div style={{ width: 48, height: 48, borderRadius: 16, background: isNext ? "var(--ink, #14110d)" : "#e7e5e4", color: isNext ? "#fff" : "var(--ink)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: 9, fontWeight: 700, color: isNext ? "#fcd34d" : "#78716c", letterSpacing: "0.5px", textTransform: "uppercase", lineHeight: 1 }}>
                    {dateObj ? dateObj.toLocaleDateString("en-US", { month: "short" }) : ""}
                  </span>
                  <span style={{ fontFamily: "var(--font-fraunces, Georgia, serif)", fontSize: 18, fontWeight: 700, lineHeight: 1 }}>
                    {dateObj ? dateObj.getDate() : "?"}
                  </span>
                </div>
                <div style={{ minWidth: 0 }}>
                  {isNext && (
                    <span style={{ display: "inline-block", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 9999, background: "#d1fae5", color: "#065f46", marginBottom: 4 }}>
                      Next Session
                    </span>
                  )}
                  <div style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)", lineHeight: 1.2 }}>{g.title}</div>
                  <div style={{ fontSize: 11, color: "#78716c", marginTop: 2 }}>{g.date}</div>
                  {(g.attendingCount ?? 0) > 0 && <div style={{ fontSize: 11, color: "#78716c", marginTop: 1 }}>{g.attendingCount} going</div>}
                </div>
              </div>
              {isMember ? (
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button type="button" onClick={() => handleRsvp(g.id, "attending")} disabled={busy}
                    style={{ padding: "8px 16px", borderRadius: 9999, fontSize: 12, fontWeight: 700, border: "none", cursor: busy ? "not-allowed" : "pointer", background: myRsvp === "attending" ? "#15803d" : "var(--ochre, #7a241c)", color: "#fff" }}>
                    {myRsvp === "attending" ? "Going ✓" : "RSVP Going"}
                  </button>
                  {myRsvp === "attending" && (
                    <button type="button" onClick={() => handleRsvp(g.id, "attending")} disabled={busy}
                      style={{ padding: "8px 12px", borderRadius: 9999, fontSize: 11, fontWeight: 600, border: "1px solid var(--rule)", cursor: "pointer", background: "transparent", color: "var(--mute)" }}>
                      Cancel
                    </button>
                  )}
                </div>
              ) : (
                <span style={{ fontSize: 11, color: "var(--mute)", flexShrink: 0 }}>Join to RSVP</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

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
  capacity: number;
  memberCount: number;
  meetingDay: string;
  meetingTime: string;
  venueType: string;
  accessible: boolean;
  locationNote?: string;
  description?: string;
  coverImageUrl?: string;
  avatarUrl?: string;
  tags?: string[];
}

interface ClusterStatus {
  isMember: boolean;
  role: string;
  joinedAt?: string;
}

interface ClusterMember {
  id: number;
  username?: string;
  name: string;
  avatarUrl: string;
  role: string;
  joinedAt?: string;
}

type TabId = "chat" | "about" | "meetups" | "members";

interface Props {
  clusterId: number;
  onBack: () => void;
}

// ── Shared SVGs ───────────────────────────────────────────────────────────────

function IconMapPin({ color = "currentColor", size = 10 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" aria-hidden="true">
      <path d="M12 22s8-7.58 8-13A8 8 0 1 0 4 9c0 5.42 8 13 8 13Z"/>
      <circle cx="12" cy="9" r="2.5"/>
    </svg>
  );
}

function IconClock({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fcd34d" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}

function IconUsers({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fcd34d" strokeWidth="2" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function IconImage({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function IconCrown({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5z"/>
    </svg>
  );
}

function IconArrowRight({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7"/>
    </svg>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function StoopDetailPanel({ clusterId, onBack }: Props) {
  const [cluster, setCluster] = useState<Cluster | null>(null);
  const [status, setStatus] = useState<ClusterStatus | null>(null);
  const [members, setMembers] = useState<ClusterMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteResult, setInviteResult] = useState<"sent" | "error" | null>(null);
  const [inviteError, setInviteError] = useState("");
  const [actionError, setActionError] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("chat");
  const [coverUploading, setCoverUploading] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(false);
    async function load() {
      try {
        const [cRes, sRes] = await Promise.all([
          fetch(`/api/cluster/${clusterId}`, { cache: "no-store" }),
          fetch(`/api/cluster/${clusterId}/status`, { cache: "no-store" }),
        ]);
        if (!cRes.ok) { if (!cancelled) setError(true); return; }
        const clusterData = await cRes.json();
        const statusData = sRes.ok ? await sRes.json() : { isMember: false, role: "" };
        if (cancelled) return;
        setCluster(clusterData);
        setStatus(statusData);
        if (statusData.isMember) {
          const mRes = await fetch(`/api/cluster/${clusterId}/members`, { cache: "no-store" });
          if (!cancelled) {
            const mData = mRes.ok ? await mRes.json() : { members: [] };
            setMembers(mData.members ?? []);
          }
        }
      } catch { if (!cancelled) setError(true); }
      finally { if (!cancelled) setLoading(false); }
    }
    load();
    return () => { cancelled = true; };
  }, [clusterId]);

  async function handleJoin() {
    if (actionLoading || !cluster) return;
    setActionLoading(true); setActionError("");
    try {
      const res = await fetch(`/api/cluster/${clusterId}/join`, { method: "POST" });
      if (res.ok) { window.location.reload(); return; }
      const data = await res.json().catch(() => ({}));
      setActionError(data?.message || "Could not join right now.");
    } catch { setActionError("Could not join right now."); }
    finally { setActionLoading(false); }
  }

  async function handleLeave() {
    if (actionLoading || !cluster) return;
    if (!confirm(`Leave ${cluster.name}?`)) return;
    setActionLoading(true); setActionError("");
    try {
      const res = await fetch(`/api/cluster/${clusterId}/leave`, { method: "POST" });
      if (res.ok) {
        setStatus({ isMember: false, role: "" }); setMembers([]);
        setCluster(prev => prev ? { ...prev, memberCount: Math.max(0, prev.memberCount - 1) } : prev);
        return;
      }
      const data = await res.json().catch(() => ({}));
      setActionError(data?.message || "Could not leave right now.");
    } catch { setActionError("Could not leave right now."); }
    finally { setActionLoading(false); }
  }

  async function handleSendInvite() {
    const email = inviteEmail.trim();
    if (!email || inviteSending) return;
    setInviteSending(true); setInviteError(""); setInviteResult(null);
    try {
      const res = await fetch(`/api/cluster/${clusterId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail: email, message: inviteMsg.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.sent) {
        setInviteResult("sent");
        setInviteEmail(""); setInviteMsg("");
      } else {
        setInviteError(data?.message || "Could not send invite. Try again.");
        setInviteResult("error");
      }
    } catch {
      setInviteError("Could not send invite. Try again.");
      setInviteResult("error");
    }
    setInviteSending(false);
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", "cover");
    try {
      const res = await fetch(`/api/cluster/${clusterId}/photo`, { method: "POST", body: fd });
      if (res.ok) {
        const data = await res.json();
        setCluster(prev => prev ? { ...prev, coverImageUrl: data.url } : prev);
      }
    } catch {}
    setCoverUploading(false);
    e.target.value = "";
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", "avatar");
    try {
      const res = await fetch(`/api/cluster/${clusterId}/photo`, { method: "POST", body: fd });
      if (res.ok) {
        const data = await res.json();
        setCluster(prev => prev ? { ...prev, avatarUrl: data.url } : prev);
      }
    } catch {}
    setAvatarUploading(false);
    e.target.value = "";
  }

  if (loading) return (
    <div style={{ padding: "60px 20px", textAlign: "center", color: "var(--mute)", fontSize: "0.9rem" }}>
      Loading stoop details…
    </div>
  );

  if (error || !cluster) return (
    <div style={{ padding: "60px 20px", textAlign: "center" }}>
      <p style={{ color: "var(--mute)", marginBottom: 16 }}>Could not load this Stoop.</p>
      <button type="button" onClick={onBack}
        style={{ padding: "9px 20px", borderRadius: 9999, background: "var(--ink)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer" }}>
        Go back
      </button>
    </div>
  );

  const isMember = status?.isMember ?? false;
  const isHost = status?.role === "host";
  const isFull = cluster.capacity > 0 && cluster.memberCount >= cluster.capacity;
  const scheduleLabel = cluster.meetingDay
    ? `Every ${capitalize(cluster.meetingDay)}${cluster.meetingTime ? ` · ${cluster.meetingTime}` : ""}`
    : null;
  const venueLabel = cluster.venueType ? (VENUE_LABEL[cluster.venueType] ?? cluster.venueType) : null;
  const hostFirstName = cluster.hostName ? cluster.hostName.split(" ")[0] : "";
  const hostInitial = cluster.hostName ? cluster.hostName.charAt(0).toUpperCase() : cluster.name.charAt(0).toUpperCase();
  const locationLine = [cluster.street, cluster.city].filter(Boolean).join(", ");

  const TABS: { id: TabId; label: string }[] = [
    { id: "chat", label: "Chat" },
    { id: "about", label: "About" },
    { id: "meetups", label: `Meetups` },
    { id: "members", label: `Members${isMember && members.length > 0 ? ` (${members.length})` : ""}` },
  ];

  const coverBg = cluster.coverImageUrl
    ? `url(${cluster.coverImageUrl}) center/cover no-repeat`
    : "linear-gradient(135deg, #0E1E32 0%, #132944 50%, #1E3B5A 100%)";

  return (
    <div style={{ paddingBottom: 40 }}>

      {/* ── Hero Card ──────────────────────────────────────────────────────── */}
      <div style={{ background: "#fff", borderRadius: 24, border: "1px solid rgba(21,20,18,0.1)", overflow: "hidden", boxShadow: "0 12px 32px -16px rgba(21,20,18,0.12)", marginBottom: 20 }}>

        {/* Cover banner */}
        <div className="sdp-cover" style={{ position: "relative", background: coverBg, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "20px", color: "#fff" }}>
          {/* Dot texture */}
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, opacity: 0.20, pointerEvents: "none", backgroundImage: "radial-gradient(#ffffff 1px, transparent 1px)", backgroundSize: "18px 18px" }} />

          {/* Top row */}
          <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            {cluster.city && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 9999, background: "rgba(0,0,0,0.35)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.15)", fontSize: 11, fontWeight: 700, letterSpacing: "0.06em" }}>
                <IconMapPin color="#fcd34d" size={12} />
                {cluster.city.toUpperCase()}
              </span>
            )}
            {isHost && (
              <>
                <input ref={coverInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleCoverUpload} />
                <button type="button" onClick={() => coverInputRef.current?.click()} disabled={coverUploading}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 9999, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.15)", fontSize: 12, fontWeight: 600, color: "#fff", cursor: coverUploading ? "not-allowed" : "pointer" }}>
                  <IconImage size={14} />
                  {coverUploading ? "Uploading…" : "Edit cover"}
                </button>
              </>
            )}
          </div>

          {/* Bottom: name + schedule */}
          <div style={{ position: "relative", zIndex: 1 }}>
            <h1 style={{ margin: "0 0 8px", fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 24, lineHeight: 1.1, letterSpacing: "-0.01em" }}>
              {cluster.name}
            </h1>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16, fontSize: 12, color: "rgba(226,232,240,0.9)", fontWeight: 500 }}>
              {scheduleLabel && (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <IconClock size={14} />
                  {scheduleLabel}
                </span>
              )}
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <IconUsers size={14} />
                {cluster.memberCount}{cluster.capacity > 0 ? ` / ${cluster.capacity}` : ""} member{cluster.memberCount !== 1 ? "s" : ""}
              </span>
            </div>
          </div>
        </div>

        {/* Action row */}
        <div style={{ padding: "16px 24px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, borderBottom: "1px solid rgba(21,20,18,0.1)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* Stoop avatar */}
            <div style={{ position: "relative", flexShrink: 0 }}>
              <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarUpload} />
              <div
                onClick={isHost ? () => avatarInputRef.current?.click() : undefined}
                title={isHost ? (avatarUploading ? "Uploading…" : "Change stoop picture") : undefined}
                style={{ width: 44, height: 44, borderRadius: 16, background: cluster.avatarUrl ? "transparent" : "#162C46", color: "#fff", fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 4px rgba(0,0,0,0.2)", overflow: "hidden", cursor: isHost ? "pointer" : "default", opacity: avatarUploading ? 0.6 : 1 }}>
                {cluster.avatarUrl
                  ? <img src={cluster.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : hostInitial}
              </div>
              <span style={{ position: "absolute", bottom: -4, right: -4, width: 16, height: 16, borderRadius: "50%", background: "var(--ochre, #7a241c)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 0 2px #fff" }} title="Stoop Host">
                <IconCrown size={9} />
              </span>
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 14, fontWeight: 800, color: "var(--ink)" }}>
                  {hostFirstName ? `Hosted by ${hostFirstName}` : cluster.name}
                </span>
                {isHost && (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 9999, background: "rgba(122,36,28,0.1)", color: "var(--ochre, #7a241c)" }}>Host</span>
                )}
              </div>
              {(locationLine || venueLabel) && (
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#78716c" }}>
                  {locationLine}{venueLabel ? ` · ${venueLabel}` : ""}
                </p>
              )}
            </div>
          </div>

          {/* Action button */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
            {actionError && <p style={{ margin: 0, fontSize: 11, color: "var(--ochre, #7a241c)" }}>{actionError}</p>}
            {isHost ? (
              <Link href={`/cluster/${clusterId}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 9999, background: "var(--ochre, #7a241c)", color: "#fff", fontSize: 12, fontWeight: 700, textDecoration: "none" }}>
                Manage Stoop
                <IconArrowRight size={14} />
              </Link>
            ) : isMember ? (
              <button type="button" onClick={handleLeave} disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: 9999, background: "transparent", border: "1px solid var(--rule, #e8e2d8)", color: "var(--ink-soft)", fontSize: 12, fontWeight: 600, cursor: actionLoading ? "not-allowed" : "pointer" }}>
                {actionLoading ? "Leaving…" : "Leave Stoop"}
              </button>
            ) : (
              <button type="button" onClick={handleJoin} disabled={actionLoading || isFull}
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 9999, background: isFull ? "var(--rule, #e8e2d8)" : "var(--ochre, #7a241c)", color: isFull ? "var(--mute)" : "#fff", fontSize: 12, fontWeight: 700, border: "none", cursor: (actionLoading || isFull) ? "not-allowed" : "pointer" }}>
                {actionLoading ? "Joining…" : isFull ? "Stoop Full" : "Join Stoop"}
                {!isFull && !actionLoading && <IconArrowRight size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Tab nav */}
        <nav role="tablist" aria-label="Stoop sections"
          style={{ background: "rgba(250,250,249,0.6)", display: "flex", overflowX: "auto", padding: "0 16px", scrollbarWidth: "none" as const }}>
          {TABS.map(t => (
            <button key={t.id} type="button" role="tab" aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              style={{ padding: "14px 12px", fontSize: 12, fontWeight: activeTab === t.id ? 800 : 600, color: activeTab === t.id ? "var(--ochre, #7a241c)" : "#78716c", borderTop: "none", borderLeft: "none", borderRight: "none", borderBottom: `2px solid ${activeTab === t.id ? "var(--ochre, #7a241c)" : "transparent"}`, background: "none", cursor: "pointer", whiteSpace: "nowrap" as const, flexShrink: 0, fontFamily: "inherit" }}>
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* ── Tab: Chat ─────────────────────────────────────────────────────────── */}
      {activeTab === "chat" && (
        <div style={{ background: "#fff", borderRadius: 24, border: "1px solid rgba(21,20,18,0.1)", padding: "16px 24px", boxShadow: "0 1px 4px rgba(21,20,18,0.06)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 12, borderBottom: "1px solid #f5f5f4", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)" }}>Stoop Room</span>
              {cluster.city && <span style={{ fontSize: 11, color: "#a8a29e" }}>• {cluster.city} Circle</span>}
            </div>
            {isMember && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: 10, fontWeight: 700, color: "#065f46", background: "#ecfdf5", border: "1px solid rgba(167,243,208,0.8)", padding: "3px 10px", borderRadius: 9999, letterSpacing: "0.05em" }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", display: "inline-block" }} />
                LIVE
              </span>
            )}
          </div>
          <StoopChatterBox clusterId={clusterId} isMember={isMember || isHost}
            meetingDay={cluster.meetingDay} meetingTime={cluster.meetingTime} city={cluster.city} />
        </div>
      )}

      {/* ── Tab: About ───────────────────────────────────────────────────────── */}
      {activeTab === "about" && (
        <div style={{ background: "#fff", borderRadius: 24, border: "1px solid rgba(21,20,18,0.1)", padding: "20px 24px", boxShadow: "0 1px 4px rgba(21,20,18,0.06)" }}>
          <h2 style={{ margin: "0 0 8px", fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 20, color: "var(--ink)" }}>
            About {cluster.name}
          </h2>
          <p style={{ margin: "0 0 20px", fontSize: 13, color: "#57534e", lineHeight: 1.65 }}>
            {cluster.description
              ? cluster.description
              : `${cluster.city ? `A local culture circle in ${cluster.city}.` : "A local culture circle."}${scheduleLabel ? ` Meets ${scheduleLabel}.` : ""}`}
          </p>

          {/* Info grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: 12, marginBottom: 20 }}>
            <div style={{ padding: 14, borderRadius: 16, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.05)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#a8a29e", marginBottom: 4 }}>Cadence</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)", lineHeight: 1.3 }}>{scheduleLabel ?? "Not set"}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 16, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.05)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#a8a29e", marginBottom: 4 }}>Neighborhood</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)", lineHeight: 1.3 }}>{cluster.city || "Not set"}</div>
              {isMember && cluster.street && (
                <div style={{ fontSize: 11, color: "#78716c", marginTop: 2 }}>Exact spot shared in chat</div>
              )}
            </div>
            <div style={{ padding: 14, borderRadius: 16, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.05)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#a8a29e", marginBottom: 4 }}>Circle Cap</div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)", lineHeight: 1.3 }}>
                {cluster.capacity > 0 ? `${cluster.capacity} Members Max` : "Open"}
              </div>
              {cluster.capacity > 0 && (
                <div style={{ fontSize: 11, color: "#78716c", marginTop: 2 }}>Kept small for real talk</div>
              )}
            </div>
          </div>

          {/* Tags */}
          {cluster.tags && cluster.tags.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: "0.5px", color: "var(--mute)", marginBottom: 8 }}>Stoop Vibe</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {cluster.tags.map(tag => (
                  <span key={tag} style={{ padding: "5px 11px", borderRadius: 9999, background: "var(--paper, #f3ece0)", border: "1px solid rgba(21,20,18,0.1)", fontSize: 11, fontWeight: 600, color: "#57534e" }}>{tag}</span>
                ))}
              </div>
            </div>
          )}

          {/* Location note or lock */}
          {cluster.locationNote && isMember && (
            <div style={{ padding: "12px 14px", borderRadius: 12, background: "rgba(122,36,28,0.06)", borderLeft: "3px solid var(--ochre, #7a241c)", marginBottom: 20 }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase" as const, color: "var(--ochre, #7a241c)", marginBottom: 4 }}>Location Note</div>
              <p style={{ margin: 0, fontSize: 13, color: "var(--ink)" }}>{cluster.locationNote}</p>
            </div>
          )}

          {/* House etiquette */}
          <div style={{ paddingTop: 8, borderTop: "1px solid #f5f5f4" }}>
            <h3 style={{ margin: "0 0 8px", fontSize: 12, fontWeight: 800, color: "var(--ink)" }}>House Etiquette</h3>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
              {[
                "Bring one film, book, song, or place you experienced that week.",
                "Phones on silent once the roundtable kicks off.",
                "Earn +25 Moveee IRL Rewards each session you check in.",
                ...(cluster.accessible ? ["This venue has step-free access."] : []),
              ].map((rule, i) => (
                <li key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#57534e" }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--ochre, #7a241c)", flexShrink: 0 }} />
                  {rule}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── Tab: Meetups ─────────────────────────────────────────────────────── */}
      {activeTab === "meetups" && (
        <div style={{ background: "#fff", borderRadius: 24, border: "1px solid rgba(21,20,18,0.1)", padding: "20px 24px", boxShadow: "0 1px 4px rgba(21,20,18,0.06)" }}>
          <StoopGatheringsSection
            clusterId={clusterId}
            meetingDay={cluster.meetingDay ?? ""}
            meetingTime={cluster.meetingTime ?? ""}
            isMember={isMember}
            isHost={isHost}
          />
        </div>
      )}

      {/* ── Tab: Members ─────────────────────────────────────────────────────── */}
      {activeTab === "members" && (
        <div style={{ background: "#fff", borderRadius: 24, border: "1px solid rgba(21,20,18,0.1)", padding: "20px 24px", boxShadow: "0 1px 4px rgba(21,20,18,0.06)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <div>
              <h2 style={{ margin: "0 0 2px", fontFamily: "var(--font-fraunces, Georgia, serif)", fontWeight: 700, fontSize: 20, color: "var(--ink)" }}>
                Circle Members
              </h2>
              {cluster.capacity > 0 && (
                <p style={{ margin: 0, fontSize: 12, color: "#78716c" }}>
                  {Math.max(0, cluster.capacity - cluster.memberCount)} spot{Math.max(0, cluster.capacity - cluster.memberCount) !== 1 ? "s" : ""} remaining in this {cluster.capacity}-person {cluster.city ? `${cluster.city} stoop` : "stoop"}.
                </p>
              )}
            </div>
            {isMember && (
              <button type="button"
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "9px 18px", minHeight: 40, borderRadius: 9999, background: "var(--ochre, #7a241c)", color: "#fff", fontSize: 13, fontWeight: 700, border: "none", cursor: "pointer", letterSpacing: "0.01em" }}
                onClick={() => { setShowInviteModal(true); setInviteResult(null); setInviteEmail(""); setInviteMsg(""); setInviteError(""); }}>
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M6.5 1v11M1 6.5h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                Invite
              </button>
            )}
          </div>

          {isMember && members.length > 0 ? (
            <div style={{ borderTop: "1px solid #f5f5f4" }}>
              {members.map(m => (
                <a key={m.id} href={m.username ? `/connect/${m.username}` : undefined}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 0", borderBottom: "1px solid #f5f5f4", textDecoration: "none", cursor: m.username ? "pointer" : "default" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 12, background: m.role === "host" ? "#162C46" : "var(--rule, #e8e2d8)", color: m.role === "host" ? "#fff" : "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                      {m.name.charAt(0).toUpperCase()}{m.name.split(" ")[1]?.charAt(0).toUpperCase() ?? ""}
                    </div>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                        <span style={{ fontSize: 12, fontWeight: 800, color: "var(--ink)" }}>{m.name.split(" ")[0]}</span>
                        {m.role === "host" && (
                          <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 9999, background: "rgba(122,36,28,0.1)", color: "var(--ochre, #7a241c)" }}>Host</span>
                        )}
                      </div>
                      {m.joinedAt && (
                        <div style={{ fontSize: 11, color: "#a8a29e", marginTop: 1 }}>
                          {cluster.city ? `${cluster.city} · ` : ""}Joined {new Date(m.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                        </div>
                      )}
                    </div>
                  </div>
                  {m.role === "host" && (
                    <span style={{ fontSize: 10, fontFamily: "var(--font-jetbrains-mono, monospace)", color: "#a8a29e", letterSpacing: "0.5px" }}>FOUNDER</span>
                  )}
                </a>
              ))}
            </div>
          ) : !isMember ? (
            <div style={{ padding: "32px 20px", textAlign: "center", background: "var(--paper, #f3ece0)", borderRadius: 16 }}>
              <p style={{ margin: "0 0 4px", fontSize: 12, fontWeight: 700, color: "var(--ink)" }}>Members only</p>
              <p style={{ margin: 0, fontSize: 11, color: "var(--mute)" }}>Join this Stoop to see who else is in the crew.</p>
            </div>
          ) : (
            <p style={{ textAlign: "center", fontSize: 13, color: "var(--mute)", padding: "24px 0" }}>No members yet — you&apos;re the first!</p>
          )}
        </div>
      )}

      {/* ── Invite Modal ─────────────────────────────────────────────────── */}
      {showInviteModal && typeof document !== "undefined" && createPortal(
        <div
          className="stoop-invite-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) { setShowInviteModal(false); setInviteResult(null); setInviteError(""); } }}
          onKeyDown={(e) => { if (e.key === "Escape") { setShowInviteModal(false); setInviteResult(null); setInviteError(""); } }}
          role="dialog"
          aria-modal="true"
          aria-label="Invite someone to this Stoop"
          tabIndex={-1}
        >
          <div className="stoop-invite-card">
            {/* Header */}
            <div className="stoop-invite-header">
              <div>
                <div className="stoop-invite-title">Invite to {cluster.name}</div>
                {cluster.city && (
                  <div className="stoop-invite-subtitle">{cluster.city}</div>
                )}
              </div>
              <button
                className="stoop-invite-close"
                onClick={() => { setShowInviteModal(false); setInviteResult(null); setInviteError(""); }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {inviteResult === "sent" ? (
              /* Success state */
              <div className="stoop-invite-success">
                <div className="stoop-invite-success-icon">
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <circle cx="20" cy="20" r="20" fill="rgba(122,36,28,0.08)" />
                    <path d="M12 20l6 6 10-12" stroke="var(--ochre,#7a241c)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="stoop-invite-success-text">
                  Invite sent to <strong>{inviteEmail || "them"}</strong>!
                </div>
                <button
                  className="stoop-invite-another"
                  onClick={() => { setInviteEmail(""); setInviteMsg(""); setInviteResult(null); setInviteError(""); }}
                >
                  Send another invite
                </button>
              </div>
            ) : (
              /* Compose form */
              <div className="stoop-invite-body">
                <label className="stoop-invite-label" htmlFor="invite-email">
                  To <span className="stoop-invite-required">*</span>
                </label>
                <input
                  id="invite-email"
                  type="email"
                  className="stoop-invite-input"
                  placeholder="friend@email.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  autoFocus
                  autoComplete="email"
                />

                <label className="stoop-invite-label" htmlFor="invite-msg" style={{ marginTop: 16 }}>
                  Personal message <span style={{ color: "var(--mute)", fontWeight: 400 }}>(optional)</span>
                </label>
                <textarea
                  id="invite-msg"
                  className="stoop-invite-textarea"
                  placeholder={`Hey — I think you'd love this Stoop. We meet ${cluster.meetingDay ? `every ${capitalize(cluster.meetingDay)}` : "regularly"}${cluster.city ? ` in ${cluster.city}` : ""}. Hope to see you there!`}
                  value={inviteMsg}
                  onChange={(e) => setInviteMsg(e.target.value)}
                  rows={3}
                />

                {inviteError && (
                  <div className="stoop-invite-error">{inviteError}</div>
                )}

                <button
                  className="stoop-invite-send"
                  onClick={handleSendInvite}
                  disabled={!inviteEmail.trim() || inviteSending}
                >
                  {inviteSending ? (
                    <span className="stoop-invite-sending">Sending…</span>
                  ) : (
                    <>
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ marginRight: 6 }}>
                        <path d="M14.5 1.5L7 9M14.5 1.5L10 14l-3-5-5-3 12.5-4.5z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      Send Invite
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
