"use client";

import { useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ClusterCheckin from "./ClusterCheckin";
import ClusterElection from "./ClusterElection";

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
  memberCount: number;
  capacity: number;
  meetingDay: string;
  meetingTime: string;
  locationNote: string;
  venueType: string;
  accessible: boolean;
}

interface ClusterMember {
  id: number;
  username?: string;
  name: string;
  avatarUrl: string;
  role: string;
  joinedAt: string;
}

interface ClusterElectionStatus {
  open: boolean;
  openUntil: string | null;
  candidates: { id: number; name: string; voteCount: number }[];
  myVote: number | null;
  totalVotes: number;
}

interface Props {
  cluster: Cluster;
  members: ClusterMember[];
  election: ClusterElectionStatus | null;
  userId: number;
  initialTab: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "checkin",  label: "Check-in" },
  { key: "members",  label: "Members" },
  { key: "election", label: "Election" },
];

const COVER_OPTIONS = [
  { key: "cocoa",      label: "Roasted Cocoa",    grad: "linear-gradient(135deg,#3D2812 0%,#593B1B 50%,#744D23 100%)" },
  { key: "midnight",   label: "Midnight Akure",   grad: "linear-gradient(135deg,#0E1E32 0%,#132944 50%,#1E3B5A 100%)" },
  { key: "terracotta", label: "Terracotta Cavee",  grad: "linear-gradient(135deg,#3B1716 0%,#5E2120 50%,#9E2A2B 100%)" },
  { key: "forest",     label: "Idanre Forest",    grad: "linear-gradient(135deg,#132A1E 0%,#1E4230 50%,#2D5E45 100%)" },
];

const AVATAR_BG = ["#271C45","#1c4a6e","#0d5e38","#5e3d1c","#3d1c5e","#1c5e5e","#7a241c"];
const HOST_MECHANISM_LABEL: Record<string, string> = {
  appointed: "Appointed", self_nominated: "Self-nominated", elected: "Elected",
};

function pickByStr(arr: string[], s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) & 0xffffffff;
  return arr[Math.abs(h) % arr.length];
}

function capitalize(s: string) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();
}

function formatJoined(iso: string) {
  if (!iso) return "";
  const d = new Date(iso.replace(" ", "T") + "Z");
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

function avatarColor(id: number): string {
  const COLS = ["#7a241c","#1976d2","#2e7d32","#b38238","#6b48a8","#8d6e63","#7b1fa2","#c2185b","#00695c","#37474f"];
  let h = 0; const s = String(id);
  for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
  return COLS[h % COLS.length];
}

function MemberAvatar({ member }: { member: ClusterMember }) {
  const bg = avatarColor(member.id);
  const ini = member.name.charAt(0).toUpperCase() + (member.name.split(" ")[1]?.[0]?.toUpperCase() ?? "");
  return (
    <span className="clu-m-av" style={{ background: bg }}>
      {member.avatarUrl
        ? <img src={member.avatarUrl} alt="" style={{ width: "100%", height: "100%", borderRadius: "50%", objectFit: "cover" }} />
        : ini}
    </span>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ClusterManagePanel({ cluster, members, election, userId, initialTab }: Props) {
  const router = useRouter();

  // Tab
  const [activeTab, setActiveTab] = useState(initialTab || "overview");

  // Cover
  const [coverGrad, setCoverGrad] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(`stoop-cover-${cluster.id}`);
      if (stored) return stored;
    }
    return pickByStr(COVER_OPTIONS.map((o) => o.grad), cluster.name);
  });
  const [showCoverModal, setShowCoverModal] = useState(false);

  // Edit details
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState(cluster.name);
  const [editDay, setEditDay] = useState(capitalize(cluster.meetingDay));
  const [editTime, setEditTime] = useState(cluster.meetingTime);
  const [editLocation, setEditLocation] = useState(
    [cluster.street, cluster.city].filter(Boolean).join(", ")
  );
  const [editAccessibility, setEditAccessibility] = useState(
    cluster.accessible ? "Ground floor, wheelchair accessible" : ""
  );
  const [saving, setSaving] = useState(false);
  const [saveToast, setSaveToast] = useState("");

  // Leave
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState("");

  // Copy link
  const [copied, setCopied] = useState(false);

  // Derived state
  const isActive = cluster.status === "active";
  const membersNeeded = Math.max(0, 4 - cluster.memberCount);
  const pct = cluster.capacity > 0 ? Math.min(100, (cluster.memberCount / cluster.capacity) * 100) : 0;
  const thresholdPct = cluster.capacity > 0 ? Math.min(100, (4 / cluster.capacity) * 100) : 33.33;
  const ini = initials(cluster.name);
  const avBg = pickByStr(AVATAR_BG, cluster.name);
  const spotsLeft = cluster.capacity > 0 ? Math.max(0, cluster.capacity - cluster.memberCount) : null;
  const inviteUrl = `https://themoveee.com/cluster/${cluster.id}/invite`;

  // ── Handlers ───────────────────────────────────────────────────────────────

  function switchTab(tab: string) {
    setActiveTab(tab);
    router.replace(`/cluster/${cluster.id}?tab=${tab}`, { scroll: false });
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this invite link:", inviteUrl);
    }
  }

  function applyCover(grad: string) {
    setCoverGrad(grad);
    try { localStorage.setItem(`stoop-cover-${cluster.id}`, grad); } catch { /* ok */ }
    setShowCoverModal(false);
    toast("Cover updated!");
  }

  async function handleSaveDetails() {
    setSaving(true);
    try {
      await fetch(`/api/cluster/${cluster.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          meetingDay: editDay.trim().toLowerCase(),
          meetingTime: editTime.trim(),
          location: editLocation.trim(),
          accessible: editAccessibility.trim().length > 0,
          locationNote: editAccessibility.trim(),
        }),
      });
      setShowEditModal(false);
      toast("Stoop details updated");
      router.refresh();
    } catch {
      toast("Could not save — try again");
    }
    setSaving(false);
  }

  async function handleLeave() {
    setLeaving(true);
    setLeaveError("");
    try {
      const res = await fetch(`/api/cluster/${cluster.id}/leave`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLeaveError(data?.message || "Could not leave right now.");
        setLeaving(false);
        return;
      }
      router.push("/connect/stoop");
      router.refresh();
    } catch {
      setLeaveError("Could not leave right now.");
      setLeaving(false);
    }
  }

  const toastRef = { timer: null as ReturnType<typeof setTimeout> | null };
  const [toastMsg, setToastMsg] = useState("");
  function toast(msg: string) {
    setToastMsg(msg);
    if (toastRef.timer) clearTimeout(toastRef.timer);
    toastRef.timer = setTimeout(() => setToastMsg(""), 2400);
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="clu-manage-bg">
      <div className="clu-manage-layout">

        {/* ── LEFT: Main content ──────────────────────────────────────────── */}
        <div className="clu-manage-main">

          {/* Hero card: cover + identity + progress + tabs */}
          <div className="clu-manage-card clu-manage-hero-card">

            {/* Cover banner */}
            <div className="clu-manage-cover" style={{ background: coverGrad }}>
              <div className="clu-manage-cover-dots" />
              <div className="clu-manage-cover-top">
                <button className="clu-manage-cover-change-btn" onClick={() => setShowCoverModal(true)}>
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="1" y="3" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.5"/><circle cx="5.5" cy="7.5" r="1.5" fill="currentColor"/><path d="M2 13l4-4 3 3 2-2 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  Change cover
                </button>
              </div>
              <div className="clu-manage-cover-bottom">
                <span className={`clu-manage-status-pill${isActive ? " clu-manage-status-pill--active" : ""}`}>
                  <span className={`clu-manage-status-dot${isActive ? " clu-manage-status-dot--active" : ""}`} />
                  {isActive
                    ? "ACTIVE STOOP • LIVE"
                    : `ARCHIVED • NEEDS ${membersNeeded} MORE TO ACTIVATE`}
                </span>
              </div>
            </div>

            {/* Identity */}
            <div className="clu-manage-identity">
              <div className="clu-manage-avatar" style={{ background: avBg }}>{ini}</div>
              <div className="clu-manage-identity-body">
                <h1 className="clu-manage-title">{cluster.name}</h1>
                <div className="clu-manage-meta">
                  {cluster.city && <span>{cluster.city}</span>}
                  {cluster.meetingDay && <span>Every {capitalize(cluster.meetingDay)}</span>}
                </div>
              </div>
              <div className="clu-manage-identity-right">
                <span className="clu-manage-host-badge">HOST</span>
                <button className="clu-manage-copy-link-btn" onClick={handleCopyLink}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M6 10L10 6M6.5 3.5l1.5-1.5a3.536 3.536 0 015 5L11.5 8.5M9.5 12.5l-1.5 1.5a3.536 3.536 0 01-5-5L4.5 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                  {copied ? "Copied ✓" : "Copy invite link"}
                </button>
              </div>
            </div>

            {/* Progress bar */}
            {cluster.capacity > 0 && (
              <div className="clu-manage-progress-wrap">
                <div className="clu-manage-progress-row">
                  <span className="clu-manage-progress-label">
                    {cluster.memberCount} / {cluster.capacity} members
                  </span>
                  <span className={`clu-manage-milestone${isActive ? " clu-manage-milestone--active" : ""}`}>
                    {isActive
                      ? "Activated! 4+ members reached"
                      : `${cluster.memberCount} of 4 needed to unlock live chat`}
                  </span>
                </div>
                <div className="clu-manage-progress-track">
                  <div className="clu-manage-progress-fill" style={{ width: `${pct}%` }} />
                  {cluster.capacity >= 4 && (
                    <div className="clu-manage-progress-threshold" style={{ left: `${thresholdPct}%` }} />
                  )}
                </div>
              </div>
            )}

            {/* Tab nav */}
            <nav className="clu-manage-tabs" id="clu-tabs">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => switchTab(t.key)}
                  className={`clu-manage-tab${activeTab === t.key ? " clu-manage-tab--active" : ""}`}
                >
                  {t.key === "members" ? (
                    <>{t.label} <span className="clu-manage-tab-count">{members.length}</span></>
                  ) : t.label}
                </button>
              ))}
            </nav>
          </div>

          {/* ── Tab panels ──────────────────────────────────────────────── */}

          {activeTab === "overview" && (
            <div className="clu-manage-panels">
              {/* Stoop Details card */}
              <div className="clu-manage-card clu-manage-panel-card">
                <div className="clu-manage-panel-header">
                  <h2 className="clu-manage-panel-title">Stoop Details</h2>
                  <button className="clu-manage-edit-link" onClick={() => setShowEditModal(true)}>
                    <svg width="11" height="11" viewBox="0 0 16 16" fill="none"><path d="M11.5 2.5l2 2-9 9H2.5v-2l9-9z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>
                    Edit details
                  </button>
                </div>
                <div className="clu-manage-detail-grid">
                  <div className="clu-manage-detail-cell">
                    <div className="clu-manage-detail-label">MEETING</div>
                    <div className="clu-manage-detail-val">
                      {cluster.meetingDay && cluster.meetingTime
                        ? `${capitalize(cluster.meetingDay)}s, ${cluster.meetingTime}`
                        : "Not set"}
                    </div>
                  </div>
                  <div className="clu-manage-detail-cell">
                    <div className="clu-manage-detail-label">LOCATION</div>
                    <div className="clu-manage-detail-val">
                      {[cluster.street, cluster.city].filter(Boolean).join(", ") || "Not set"}
                    </div>
                  </div>
                  <div className="clu-manage-detail-cell">
                    <div className="clu-manage-detail-label">HOST MECHANISM</div>
                    <div className="clu-manage-detail-val">
                      {HOST_MECHANISM_LABEL[cluster.hostMechanism] ?? cluster.hostMechanism ?? "—"}
                    </div>
                  </div>
                  <div className="clu-manage-detail-cell">
                    <div className="clu-manage-detail-label">ACCESSIBILITY</div>
                    <div className="clu-manage-detail-val" style={{ color: cluster.accessible ? "inherit" : "var(--mute)" }}>
                      {cluster.accessible
                        ? (cluster.locationNote || "Step-free access")
                        : "Not specified"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Grow your Stoop card — only when not active */}
              {!isActive && (
                <div className="clu-manage-card clu-manage-panel-card">
                  <div className="clu-manage-panel-header">
                    <h2 className="clu-manage-panel-title">Grow your Stoop</h2>
                    <span className="clu-manage-needed-pill">{membersNeeded} more to activate</span>
                  </div>
                  <div className="clu-manage-grow-box">
                    <div>
                      <div className="clu-manage-grow-box-title">Share your invite link</div>
                      <p className="clu-manage-grow-box-sub">
                        You need <strong>4 members</strong> to activate. Invite neighbours and friends in your area.
                      </p>
                    </div>
                    <div className="clu-manage-url-row">
                      <span className="clu-manage-url-text">{inviteUrl}</span>
                      <button className="clu-manage-url-copy-btn" onClick={handleCopyLink}>
                        {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <button className="clu-manage-share-btn" onClick={handleCopyLink}>
                      Share invite link
                      <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </button>
                  </div>
                </div>
              )}

              {/* Leave / cluster ID footer */}
              <div className="clu-manage-leave-row">
                <button className="clu-manage-leave-btn" onClick={() => setShowLeaveModal(true)}>
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M6 14H3a1 1 0 01-1-1V3a1 1 0 011-1h3M11 11l3-3-3-3M14 8H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  Leave this Stoop
                </button>
                <span className="clu-manage-cluster-id">CLUSTER #{cluster.id}</span>
              </div>
            </div>
          )}

          {activeTab === "checkin" && (
            <div className="clu-manage-card clu-manage-panel-card">
              <div className="clu-manage-panel-header">
                <div>
                  <h2 className="clu-manage-panel-title">Check-in</h2>
                  <p className="clu-manage-panel-sub">Share your QR code with members when they arrive at the Stoop.</p>
                </div>
                {!isActive && (
                  <span className="clu-manage-locked-badge">LOCKED • {cluster.memberCount}/4</span>
                )}
              </div>

              {isActive ? (
                <ClusterCheckin clusterId={cluster.id} isHost={true} />
              ) : (
                <div className="clu-manage-locked-card">
                  <div className="clu-manage-locked-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.75"/><path d="M8 11V7a4 4 0 118 0v4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/></svg>
                  </div>
                  <div>
                    <div className="clu-manage-locked-title">Check-in is only available for active Stoops.</div>
                    <p className="clu-manage-locked-sub">
                      Invite <strong>{membersNeeded} more {membersNeeded === 1 ? "member" : "members"}</strong> to activate{cluster.name ? ` ${cluster.name}` : ""} and unlock{cluster.meetingDay ? ` ${capitalize(cluster.meetingDay)}` : ""} session QR check-ins.
                    </p>
                  </div>
                  <button className="clu-manage-locked-cta" onClick={handleCopyLink}>
                    Share invite link
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === "members" && (
            <div className="clu-manage-card clu-manage-panel-card">
              <div className="clu-manage-panel-header">
                <div className="clu-manage-panel-header-left">
                  <h2 className="clu-manage-panel-title">Members</h2>
                  <span className="clu-manage-members-badge">{members.length}</span>
                </div>
              </div>

              {members.length === 0 ? (
                <p className="clu-manage-empty-note">No members yet — you&apos;re the first!</p>
              ) : (
                <div className="clu-manage-member-list">
                  {members.map((m) => (
                    <a
                      key={m.id}
                      href={m.username ? `/connect/${m.username}` : undefined}
                      className="clu-manage-member-row"
                      style={{ textDecoration: "none", cursor: m.username ? "pointer" : "default" }}
                    >
                      <div className="clu-manage-member-left">
                        <MemberAvatar member={m} />
                        <div className="clu-manage-member-info">
                          <span className="clu-manage-member-name">{m.name}</span>
                          <span className={`clu-manage-member-role-badge${m.role === "host" ? " clu-manage-member-role-badge--host" : ""}`}>
                            {m.role === "host" ? "HOST" : "MEMBER"}
                          </span>
                        </div>
                      </div>
                      <span className="clu-manage-member-joined">
                        {formatJoined(m.joinedAt)}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "election" && (
            <div className="clu-manage-card clu-manage-panel-card">
              <div className="clu-manage-panel-header">
                <div>
                  <h2 className="clu-manage-panel-title">Host Election</h2>
                  <p className="clu-manage-panel-sub">
                    Mechanism: <strong>{HOST_MECHANISM_LABEL[cluster.hostMechanism] ?? cluster.hostMechanism ?? "Self-nominated"}</strong>
                  </p>
                </div>
                {!isActive && (
                  <span className="clu-manage-locked-badge">LOCKED • {cluster.memberCount}/4</span>
                )}
              </div>

              {isActive ? (
                <ClusterElection
                  clusterId={cluster.id}
                  myUserId={userId}
                  initialElection={election}
                  hostName={cluster.hostName}
                />
              ) : (
                <div className="clu-manage-locked-card">
                  <div className="clu-manage-locked-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </div>
                  <div>
                    <div className="clu-manage-locked-title">Elections are only available for active Stoops.</div>
                    <p className="clu-manage-locked-sub">
                      Once <strong>{membersNeeded} more {membersNeeded === 1 ? "member" : "members"}</strong> join, seasonal host nominations and circle voting become available.
                    </p>
                  </div>
                  <button className="clu-manage-locked-cta" onClick={handleCopyLink}>
                    Invite members
                  </button>
                </div>
              )}
            </div>
          )}

        </div>

        {/* ── RIGHT: Sidebar ──────────────────────────────────────────────── */}
        <aside className="clu-manage-sidebar">

          {/* Stats card */}
          <div className="clu-manage-card clu-manage-sidebar-card">
            <div className="clu-manage-sidebar-header">
              <span className="clu-manage-sidebar-label">STOOP STATS</span>
              <span className={`clu-manage-sidebar-status${isActive ? " clu-manage-sidebar-status--active" : ""}`}>
                {isActive ? "Active" : `Pending ${membersNeeded > 0 ? 4 : ""}`}
              </span>
            </div>
            <div className="clu-manage-stats-list">
              <div className="clu-manage-stat-row">
                <span className="clu-manage-stat-key">Members</span>
                <span className="clu-manage-stat-val">{cluster.memberCount}</span>
              </div>
              {cluster.capacity > 0 && (
                <>
                  <div className="clu-manage-stat-row">
                    <span className="clu-manage-stat-key">Capacity</span>
                    <span className="clu-manage-stat-val">{cluster.capacity}</span>
                  </div>
                  <div className="clu-manage-stat-row">
                    <span className="clu-manage-stat-key">Spots left</span>
                    <span className="clu-manage-stat-val" style={{ color: spotsLeft === 0 ? "var(--ochre,#7a241c)" : "inherit" }}>
                      {spotsLeft === 0 ? "Full" : spotsLeft}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Quick links */}
          <div className="clu-manage-card clu-manage-sidebar-card">
            <div className="clu-manage-sidebar-label" style={{ marginBottom: 12 }}>QUICK LINKS</div>
            <div className="clu-manage-quicklinks">
              <Link href={`/stoop/${cluster.id}`} className="clu-manage-quicklink">
                <span className="clu-manage-quicklink-icon clu-manage-quicklink-icon--eye">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="1.75"/><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.75"/></svg>
                </span>
                <span className="clu-manage-quicklink-label">Public view</span>
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" className="clu-manage-quicklink-arrow"><path d="M3 3h10v10M3 13L13 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
              </Link>
              <button className="clu-manage-quicklink" onClick={() => switchTab("checkin")}>
                <span className="clu-manage-quicklink-icon clu-manage-quicklink-icon--qr">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.75"/><rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.75"/><rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.75"/><rect x="5" y="5" width="3" height="3" fill="currentColor"/><rect x="16" y="5" width="3" height="3" fill="currentColor"/><rect x="5" y="16" width="3" height="3" fill="currentColor"/><path d="M14 14h3v3M17 17v3h3M14 20h3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/></svg>
                </span>
                <span className="clu-manage-quicklink-label">Check-in QR</span>
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" className="clu-manage-quicklink-arrow"><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <button className="clu-manage-quicklink" onClick={() => switchTab("members")}>
                <span className="clu-manage-quicklink-icon clu-manage-quicklink-icon--users">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/><circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="1.75"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/></svg>
                </span>
                <span className="clu-manage-quicklink-label">Manage members</span>
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" className="clu-manage-quicklink-arrow"><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
            </div>
          </div>

          <footer className="clu-manage-footer">
            <span>© {new Date().getFullYear()} The Moveee</span>
            <div className="clu-manage-footer-links">
              <a href="/about">Help</a>
              <a href="/legal/privacy">Privacy</a>
            </div>
          </footer>
        </aside>

      </div>

      {/* ── Toast ──────────────────────────────────────────────────────────── */}
      {toastMsg && (
        <div className="clu-manage-toast">{toastMsg}</div>
      )}

      {/* ── Modals (portals) ───────────────────────────────────────────────── */}

      {/* Edit details */}
      {showEditModal && typeof document !== "undefined" && createPortal(
        <div className="clu-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowEditModal(false); }}>
          <div className="clu-modal-card">
            <div className="clu-modal-header">
              <h3 className="clu-modal-title">Edit Stoop Details</h3>
              <button className="clu-modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <div className="clu-modal-body">
              <label className="clu-modal-label">Stoop Name</label>
              <input className="clu-modal-input" value={editName} onChange={(e) => setEditName(e.target.value)} />

              <div className="clu-modal-row">
                <div>
                  <label className="clu-modal-label">Meeting Day</label>
                  <input className="clu-modal-input" value={editDay} onChange={(e) => setEditDay(e.target.value)} placeholder="e.g. Wednesday" />
                </div>
                <div>
                  <label className="clu-modal-label">Meeting Time</label>
                  <input className="clu-modal-input" value={editTime} onChange={(e) => setEditTime(e.target.value)} placeholder="e.g. 6:30pm" />
                </div>
              </div>

              <label className="clu-modal-label">Location</label>
              <input className="clu-modal-input" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} placeholder="Street, City" />

              <label className="clu-modal-label">Accessibility Notes</label>
              <input className="clu-modal-input" value={editAccessibility} onChange={(e) => setEditAccessibility(e.target.value)} placeholder="e.g. Ground floor lounge, wheelchair accessible" />
            </div>
            <button className="clu-modal-save-btn" onClick={handleSaveDetails} disabled={saving}>
              {saving ? "Saving…" : "Save Stoop Details"}
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Cover picker */}
      {showCoverModal && typeof document !== "undefined" && createPortal(
        <div className="clu-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCoverModal(false); }}>
          <div className="clu-modal-card">
            <div className="clu-modal-header">
              <h3 className="clu-modal-title">Choose Cover Palette</h3>
              <button className="clu-modal-close" onClick={() => setShowCoverModal(false)}>×</button>
            </div>
            <div className="clu-cover-grid">
              {COVER_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  className="clu-cover-swatch"
                  style={{ background: opt.grad }}
                  onClick={() => applyCover(opt.grad)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Leave confirmation */}
      {showLeaveModal && typeof document !== "undefined" && createPortal(
        <div className="clu-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowLeaveModal(false); setLeaveError(""); } }}>
          <div className="clu-modal-card clu-modal-card--sm">
            <h3 className="clu-modal-title" style={{ marginBottom: 8 }}>Leave {cluster.name}?</h3>
            <p className="clu-modal-body-text">
              You are currently the founding host of this Stoop. Leaving will transfer or archive the circle until another member claims host.
            </p>
            {leaveError && <p className="clu-modal-error">{leaveError}</p>}
            <div className="clu-modal-leave-actions">
              <button className="clu-modal-cancel-btn" onClick={() => { setShowLeaveModal(false); setLeaveError(""); }}>
                Stay in Stoop
              </button>
              <button className="clu-modal-leave-confirm-btn" onClick={handleLeave} disabled={leaving}>
                {leaving ? "Leaving…" : "Confirm Leave"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
