"use client";

import { useState, useEffect, useCallback } from "react";
import { openComposer } from "@/lib/composerBus";

interface PortfolioItem {
  id: string;
  title: string;
  type: string;
  description: string;
  media: { type: string; url: string }[];
  external_url: string;
  tags: string[];
  created_at: string;
}

interface PinnedPost {
  id: number;
  slug: string;
  text: string;
  image_url: string;
  template_type: string;
  tag: string;
}

const TYPE_LABEL: Record<string, string> = {
  lookbook: "Lookbook", writing: "Writing", video: "Video",
  audio: "Audio", design: "Design", link: "Link",
};

const PINNED_BADGE: Record<string, { label: string; cls: string }> = {
  "project":       { label: "Project",      cls: "prf-pinned-badge--showcase" },
  "cultural-take": { label: "Cultural Take", cls: "prf-pinned-badge--take" },
  "hidden-gem":    { label: "Place",         cls: "prf-pinned-badge--gem" },
  "food-review":   { label: "Food Review",   cls: "prf-pinned-badge--food" },
};

function IconBrush({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

function IconPin({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="17" x2="12" y2="22" />
      <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24z" />
    </svg>
  );
}

function TypeIcon({ type }: { type: string }) {
  const s = { width: 28, height: 28, strokeWidth: 1.6, stroke: "currentColor", fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (type === "writing")  return <svg viewBox="0 0 24 24" {...s}><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>;
  if (type === "video")    return <svg viewBox="0 0 24 24" {...s}><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>;
  if (type === "audio")    return <svg viewBox="0 0 24 24" {...s}><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>;
  if (type === "design")   return <svg viewBox="0 0 24 24" {...s}><circle cx="13.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="10.5" r="2.5"/><circle cx="8.5" cy="7.5" r="2.5"/><circle cx="6.5" cy="12.5" r="2.5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>;
  if (type === "link")     return <svg viewBox="0 0 24 24" {...s}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>;
  // lookbook / fallback
  return <svg viewBox="0 0 24 24" {...s}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>;
}

interface Props {
  username: string;
  unlocked: boolean;
  reputationTier: string;
  isOwnProfile?: boolean;
}

export default function PortfolioTab({ username, unlocked, reputationTier, isOwnProfile }: Props) {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [pinnedPosts, setPinnedPosts] = useState<PinnedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<PortfolioItem | null>(null);
  // Management state (own profile only)
  const [showPicker, setShowPicker] = useState(false);
  const [myPosts, setMyPosts] = useState<PinnedPost[]>([]);
  const [pinning, setPinning] = useState<number | null>(null);
  const [pinError, setPinError] = useState("");

  const load = useCallback(() => {
    if (!unlocked) { setLoading(false); return; }
    fetch(`/api/connect/${username}/portfolio`)
      .then(r => r.ok ? r.json() : { items: [], pinned_posts_data: [] })
      .then(d => {
        setItems(d.items ?? []);
        setPinnedPosts(d.pinned_posts_data ?? []);
      })
      .catch(() => { setItems([]); setPinnedPosts([]); })
      .finally(() => setLoading(false));
  }, [username, unlocked]);

  useEffect(() => { load(); }, [load]);

  async function togglePin(postId: number, pinned: boolean) {
    setPinning(postId);
    setPinError("");
    try {
      const res = await fetch("/api/user/portfolio/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post_id: postId, pinned }),
      });
      if (!res.ok) throw new Error("Could not update pin.");
      if (pinned) {
        const post = myPosts.find(p => p.id === postId);
        if (post) setPinnedPosts(prev => [...prev, post]);
      } else {
        setPinnedPosts(prev => prev.filter(p => p.id !== postId));
      }
    } catch (e: any) {
      setPinError(e.message ?? "Could not update pin.");
    }
    setPinning(null);
  }

  function openPicker() {
    setShowPicker(true);
    fetch(`/api/connect/${username}/posts?per_page=50&template=project`)
      .then(r => r.ok ? r.json() : { posts: [] })
      .then(d => setMyPosts(Array.isArray(d.posts) ? d.posts : []))
      .catch(() => setMyPosts([]));
  }

  if (!unlocked) {
    if (isOwnProfile) {
      return (
        <div className="prf-portfolio-gate">
          <p className="prf-portfolio-gate-title">Portfolio locked</p>
          <p className="prf-portfolio-gate-desc">
            Your public portfolio unlocks at <strong>Taste Maker</strong> status (500 points).
            Keep contributing to unlock it.
          </p>
          <button type="button" className="pf-btn pf-add-btn" style={{ marginTop: 12 }} onClick={() => openComposer("art")}>
            <IconBrush /> Post a Project
          </button>
        </div>
      );
    }
    return (
      <div className="prf-portfolio-gate">
        <p className="prf-portfolio-gate-title">Portfolio coming soon</p>
        <p className="prf-portfolio-gate-desc">
          The portfolio tab unlocks at Taste Maker status (500 points).
          This member is currently at <strong>{reputationTier}</strong> tier.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="prf-loading">
        {Array.from({ length: 3 }).map((_, i) => <div key={i} className="prf-skeleton" />)}
      </div>
    );
  }

  if (items.length === 0 && pinnedPosts.length === 0) {
    if (isOwnProfile) {
      return (
        <div className="prf-portfolio-gate">
          <p className="prf-portfolio-gate-title">Your portfolio is empty</p>
          <p className="prf-portfolio-gate-desc">Post a project and it will appear here automatically.</p>
          <button type="button" className="pf-btn pf-add-btn" style={{ marginTop: 12 }} onClick={() => openComposer("art")}>
            <IconBrush /> Post a Project
          </button>
        </div>
      );
    }
    return <p className="prf-empty">No portfolio items yet.</p>;
  }

  return (
    <>
      {/* Owner management toolbar */}
      {isOwnProfile && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <button type="button" className="pf-btn pf-add-btn" onClick={() => openComposer("art")}>
            <IconBrush /> Post a Project
          </button>
          <button type="button" className="pf-btn" onClick={openPicker}>
            + Pin a project
          </button>
          {pinError && <span style={{ fontSize: "0.78rem", color: "var(--ochre)" }}>{pinError}</span>}
        </div>
      )}

      {/* Pin picker (own profile only) */}
      {isOwnProfile && showPicker && (
        <div style={{ marginBottom: 20, padding: "12px 16px", background: "var(--paper-deep, #ede6d6)", borderRadius: "var(--radius-lg, 6px)", border: "1px solid var(--rule)" }}>
          <p className="pf-section-label" style={{ marginBottom: 8 }}>Choose a project to pin</p>
          {myPosts.length === 0 ? (
            <p className="pf-locked-note">No project posts found.</p>
          ) : (
            myPosts
              .filter(p => !pinnedPosts.some(pp => pp.id === p.id))
              .map(post => (
                <div key={post.id} className="pf-pin-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="pf-pin-tag">{post.tag || post.template_type}</p>
                    <p className="pf-pin-text">{post.text}</p>
                  </div>
                  <button onClick={() => togglePin(post.id, true)} disabled={pinning === post.id} className="pf-btn">
                    Pin
                  </button>
                </div>
              ))
          )}
          <button onClick={() => setShowPicker(false)} className="pf-btn pf-add-btn" style={{ marginTop: 8 }}>Close</button>
        </div>
      )}

      <div className="prf-portfolio-grid">
        {pinnedPosts.map(post => (
          <PinnedPostCard
            key={`pin-${post.id}`}
            post={post}
            canUnpin={!!isOwnProfile}
            pinning={pinning === post.id}
            onUnpin={() => togglePin(post.id, false)}
          />
        ))}
        {items.map(item => (
          <PortfolioCard key={item.id} item={item} onClick={() => setSelected(item)} />
        ))}
      </div>

      {selected && (
        <div className="prf-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="prf-modal" onClick={e => e.stopPropagation()}>
            <button className="prf-modal-close" onClick={() => setSelected(null)}>✕</button>
            {selected.media?.[0]?.url && (
              selected.media[0].type === "image"
                ? <img src={selected.media[0].url} alt={selected.title} className="prf-modal-img" />
                : null
            )}
            <div className="prf-modal-body">
              <p className="prf-modal-type">{TYPE_LABEL[selected.type] ?? selected.type}</p>
              <h2 className="prf-modal-title">{selected.title}</h2>
              {selected.description && <p className="prf-modal-desc">{selected.description}</p>}
              {selected.external_url && (
                <a
                  href={selected.external_url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="prf-modal-link"
                >
                  View project →
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function PinnedPostCard({ post, canUnpin, pinning, onUnpin }: {
  post: PinnedPost;
  canUnpin?: boolean;
  pinning?: boolean;
  onUnpin?: () => void;
}) {
  const badge = PINNED_BADGE[post.template_type] ?? { label: post.tag || post.template_type, cls: "prf-pinned-badge--default" };
  return (
    <div className="prf-portfolio-card prf-pinned-card" style={{ position: "relative" }}>
      {canUnpin && (
        <button
          type="button"
          className="pf-btn pf-btn--danger"
          disabled={pinning}
          onClick={onUnpin}
          style={{ position: "absolute", top: 8, right: 8, zIndex: 2, padding: "2px 8px", fontSize: "0.72rem" }}
        >
          Unpin
        </button>
      )}
      <a href={`/community/${post.slug}`} style={{ display: "contents", textDecoration: "none", color: "inherit" }}>
        <span className="prf-pinned-pin"><IconPin /></span>
        <span className={`prf-pinned-badge ${badge.cls}`}>{badge.label}</span>
        {post.image_url && (
          <img src={post.image_url} alt={post.tag || "Community post"} className="prf-portfolio-thumb" />
        )}
        <div className="prf-portfolio-card-body">
          {post.text && <p className="prf-portfolio-card-desc">{post.text}</p>}
        </div>
      </a>
    </div>
  );
}

function PortfolioCard({ item, onClick }: { item: PortfolioItem; onClick: () => void }) {
  const thumb = item.media?.find(m => m.type === "image")?.url;

  return (
    <div className="prf-portfolio-card" onClick={onClick} role="button" tabIndex={0}
      onKeyDown={e => e.key === "Enter" && onClick()}>
      {thumb ? (
        <img src={thumb} alt={item.title} className="prf-portfolio-thumb" />
      ) : (
        <div className="prf-portfolio-thumb-placeholder">
          <TypeIcon type={item.type} />
        </div>
      )}
      <div className="prf-portfolio-card-body">
        <p className="prf-portfolio-card-type">{TYPE_LABEL[item.type] ?? item.type}</p>
        <h3 className="prf-portfolio-card-title">{item.title}</h3>
        {item.description && <p className="prf-portfolio-card-desc">{item.description}</p>}
      </div>
    </div>
  );
}
