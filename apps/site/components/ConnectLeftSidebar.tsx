"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";
import { openComposerSearch } from "@/lib/composerBus";
import { openSearchModal } from "@/lib/searchModalBus";
import "./connect-left-sidebar.css";

const SITE_URL = "https://themoveee.com";

const NAV_MAIN = [
  { href: "/feed",          label: "Feed",      icon: "feed"   },
  { href: "/connect/stoop", label: "Stoop IRL", icon: "stoop"  },
  { href: "/events",        label: "Events",    icon: "events" },
  { href: "/games/trivia",  label: "Trivia",    icon: "games"  },
] as const;

const HUB_SPACES = [
  { slug: "music",      label: "Music",      color: "#10b981" },
  { slug: "fashion",    label: "Fashion",    color: "#3b82f6" },
  { slug: "art",        label: "Art",        color: "#a855f7" },
  { slug: "literature", label: "Literature", color: "#f59e0b" },
  { slug: "film",       label: "Film",       color: "#ef4444" },
  { slug: "food",       label: "Food",       color: "#f97316" },
  { slug: "travel",     label: "Travel",     color: "#06b6d4" },
  { slug: "tech",       label: "Tech",       color: "#6366f1" },
] as const;

interface PageCta { label: string; event?: "compose"; href?: string }

function getPageCta(pathname: string): PageCta {
  if (pathname === "/feed" || pathname.startsWith("/hub/") || pathname.startsWith("/connect/")) {
    return { label: "Create Post", event: "compose" };
  }
  if (pathname.startsWith("/events")) {
    return { label: "Browse Events", href: "/events" };
  }
  if (pathname.startsWith("/games")) {
    return { label: "Play Trivia", href: "/games/trivia" };
  }
  if (pathname.startsWith("/discover")) {
    return { label: "Find People", href: "/discover" };
  }
  if (pathname.startsWith("/member")) {
    return { label: "Edit Profile", href: "/member" };
  }
  return { label: "Create Post", event: "compose" };
}

function SidebarIcon({ name }: { name: string }) {
  const p = { width: 16, height: 16, fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (name) {
    case "feed":
      return (
        <svg {...p} viewBox="0 0 24 24">
          <circle cx="6" cy="7" r="2.5" />
          <line x1="11" y1="5.8" x2="21" y2="5.8" />
          <line x1="11" y1="8.2" x2="17" y2="8.2" />
          <line x1="3" y1="14" x2="21" y2="14" />
          <line x1="3" y1="17.5" x2="21" y2="17.5" />
          <line x1="3" y1="21" x2="14" y2="21" />
        </svg>
      );
    case "stoop":
      return <svg {...p} viewBox="0 0 24 24"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>;
    case "events":
      return <svg {...p} viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
    case "games":
      return <svg {...p} viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="4" /><path d="M7 12h.01M17 12h.01M14 9l1.5 1.5M15.5 9L14 10.5" /></svg>;
    case "magazine":
      return <svg {...p} viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>;
    case "search":
      return <svg {...p} viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.35-4.35" /></svg>;
    case "plus":
      return <svg {...p} strokeWidth={2.2} viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>;
    case "bell":
      return <svg {...p} viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>;
    case "chevron-down":
      return <svg {...p} strokeWidth={2} viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9" /></svg>;
    default:
      return null;
  }
}

export default function ConnectLeftSidebar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [hubsOpen, setHubsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const user = session?.user as any;

  // Fetch notification count when authenticated
  useEffect(() => {
    if (status !== "authenticated") { setNotifCount(0); return; }
    fetch("/api/notifications/count")
      .then(r => r.ok ? r.json() : null)
      .then(d => setNotifCount(d?.count ?? 0))
      .catch(() => {});
  }, [status]);

  // Close drop-up when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  // Close drop-up on route change
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  async function handleSignOut() {
    setMenuOpen(false);
    try { await fetch("/api/auth/clear-cookies", { method: "POST" }); } catch {}
    signOut({ callbackUrl: "/login" });
  }

  function isActive(href: string) {
    if (href === "/feed") return pathname === "/feed";
    return pathname.startsWith(href);
  }

  const onComposePage =
    pathname === "/feed" ||
    pathname.startsWith("/hub/") ||
    pathname.startsWith("/connect/");

  function handleCreatePost() {
    if (onComposePage) {
      openComposerSearch();
    } else {
      try { sessionStorage.setItem("csoAutoOpen", "1"); } catch {}
      router.push("/feed");
    }
  }

  const pageCta = getPageCta(pathname);
  function handlePageCta() {
    if (pageCta.event === "compose") {
      handleCreatePost();
    } else if (pageCta.href) {
      router.push(pageCta.href);
    }
  }

  function handleSearch() {
    openSearchModal();
  }

  return (
    <aside className="clsb-sidebar">
      {/* Nav card */}
      <div className="clsb-nav-card">
        {/* Brand wordmark */}
        <div className="clsb-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-dark.png" alt="Moveee" height={20} className="clsb-logo clsb-logo--light" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.png" alt="" aria-hidden="true" height={20} className="clsb-logo clsb-logo--dark" />
        </div>

        {/* Search trigger */}
        <button type="button" className="clsb-search-trigger" onClick={handleSearch} aria-label="Search">
          <SidebarIcon name="search" />
          <span>Search…</span>
          <kbd className="clsb-search-kbd">⌘K</kbd>
        </button>

        {/* Nav links */}
        <nav className="clsb-nav" aria-label="Main navigation">
          {NAV_MAIN.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`clsb-nav-link${isActive(item.href) ? " active" : ""}`}
            >
              <SidebarIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
          <a
            href={`${SITE_URL}/magazine`}
            className="clsb-nav-link clsb-nav-link--external"
            target="_blank"
            rel="noopener noreferrer"
          >
            <SidebarIcon name="magazine" />
            Magazine
            <svg className="clsb-nav-ext-arrow" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 17L17 7" /><path d="M7 7h10v10" />
            </svg>
          </a>
        </nav>

        {/* Hubs section */}
        <button
          type="button"
          className={`clsb-hubs-toggle${hubsOpen ? " open" : ""}`}
          onClick={() => setHubsOpen(v => !v)}
        >
          Hubs
          <span className="clsb-hubs-toggle-chevron"><SidebarIcon name="chevron-down" /></span>
        </button>
        {hubsOpen && (
          <div className="clsb-hubs-list">
            {HUB_SPACES.map((hub) => (
              <Link key={hub.slug} href={`/hub/${hub.slug}`} className="clsb-hub-link">
                <span className="clsb-hub-dot" style={{ background: hub.color }} />
                {hub.label}
              </Link>
            ))}
          </div>
        )}

        {/* Page-contextual CTA */}
        <button type="button" className="clsb-create-btn" onClick={handlePageCta}>
          {pageCta.event === "compose" && <SidebarIcon name="plus" />}
          {pageCta.label}
        </button>
      </div>

      {/* Bottom user pill */}
      {status === "authenticated" && user ? (
        <div className="clsb-user-pill-wrap" ref={menuRef}>
          {/* Drop-up menu — opens above the pill */}
          {menuOpen && (
            <div className="clsb-dropup tb-user-menu" role="menu">
              <div className="tb-user-header">
                <div>
                  <div className="tb-user-name">{user.displayName || user.name}</div>
                  <div className="tb-user-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                </div>
                {user?.username && (
                  <a href={`${SITE_URL}/connect/${user.username}`} target="_blank" rel="noopener noreferrer" className="tb-user-profile-icon" aria-label="View public profile">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></svg>
                  </a>
                )}
              </div>
              <div className="tb-user-divider" />
              <Link href="/member" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Dashboard</Link>
              {user?.username && (
                <Link href={`/connect/${user.username}?tab=shelf`} className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Shelf</Link>
              )}
              {user?.username && (
                <Link href={`/connect/${user.username}?tab=portfolio`} className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Portfolio</Link>
              )}
              <Link href="/member/bookmarks" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Bookmarks</Link>
              {user?.tier === "patron" && (
                <Link href="/member/events" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Events</Link>
              )}
              <Link href="/member/wallet" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Wallet</Link>
              <Link href="/member/analytics" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Analytics</Link>
              <Link href="/member/analytics#referrals" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Referrals</Link>
              <Link href="/member/settings" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Settings</Link>
              {user?.isVendor && (
                <Link href="/vendor/dashboard" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Vendor Dashboard</Link>
              )}
              <div className="tb-user-divider" />
              <button
                type="button"
                className="tb-user-item tb-user-item--theme"
                role="menuitem"
                onClick={() => { toggleTheme(); setMenuOpen(false); }}
              >
                {theme === "dark" ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
                )}
                {theme === "dark" ? "Light mode" : "Dark mode"}
              </button>
              <button className="tb-user-item tb-user-item--danger" role="menuitem" onClick={handleSignOut}>Sign out</button>
            </div>
          )}

          {/* Pill row */}
          <div className="clsb-user-pill">
            <button
              type="button"
              className="clsb-pill-identity"
              onClick={() => setMenuOpen(v => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="User menu"
            >
              <span className="clsb-avatar">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" loading="lazy" />
                ) : (
                  <span className="clsb-avatar-initial">
                    {(user.displayName || user.name || user.username || "M").charAt(0).toUpperCase()}
                  </span>
                )}
              </span>
              <span className="clsb-user-info">
                <span className="clsb-user-name">{user.displayName || user.name}</span>
                <span className="clsb-user-handle">@{user.username}</span>
              </span>
            </button>
            <span className="clsb-bell-wrap">
              <button
                type="button"
                className="clsb-bell-btn"
                aria-label="Notifications"
                onClick={() => router.push("/member/notifications")}
              >
                <SidebarIcon name="bell" />
              </button>
              {notifCount > 0 && <span className="clsb-bell-dot" aria-hidden />}
            </span>
          </div>
        </div>
      ) : status === "unauthenticated" ? (
        <div className="clsb-auth-pill">
          <button
            type="button"
            className="clsb-btn-ghost"
            onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
          >
            Sign in
          </button>
          <button
            type="button"
            className="clsb-btn-solid"
            onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
          >
            Join
          </button>
        </div>
      ) : null}
    </aside>
  );
}
