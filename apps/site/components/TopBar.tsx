"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { onOpenSearchModal } from "@/lib/searchModalBus";
import SearchModal from "@/components/SearchModal";
import NotificationBell from "@/components/NotificationBell";
import { openComposer } from "@/lib/composerBus";
import { useTheme } from "@/context/ThemeContext";
import "./top-bar.css";

const NAV_MAIN = [
  { href: "/feed",          label: "Feed"      },
  { href: "/connect/stoop", label: "Stoop"     },
  { href: "/events",        label: "Events"    },
  { href: "/games/trivia",  label: "Trivia"    },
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

export default function TopBar() {
  const { data: session, status } = useSession();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [spacesOpen, setSpacesOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const spacesRef = useRef<HTMLDivElement>(null);
  const user = session?.user as any;

  function isActive(href: string) {
    if (href === "/feed") return pathname === "/feed";
    return pathname.startsWith(href);
  }

  // Subscribe to the cross-app search-open bus (e.g. from the nav rail or events page)
  useEffect(() => onOpenSearchModal(() => setSearchOpen(true)), []);

  // ⌘K / Ctrl+K global shortcut — mounted once here, not in ConnectHeader
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close user menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  // Close spaces dropdown on outside click
  useEffect(() => {
    if (!spacesOpen) return;
    function handleClick(e: MouseEvent) {
      if (spacesRef.current && !spacesRef.current.contains(e.target as Node)) {
        setSpacesOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [spacesOpen]);

  function openMobileNav() {
    window.dispatchEvent(new Event("moveee:open-mobile-nav"));
  }

  const handleSignOut = async () => {
    try { await fetch("/api/auth/clear-cookies", { method: "POST" }); } catch {}
    signOut({ callbackUrl: "/login" });
  };

  return (
    <>
      <header className="tb-bar">
        <div className="tb-inner">
          {/* Hamburger — mobile only */}
          <button type="button" className="tb-hamburger" onClick={openMobileNav} aria-label="Open menu">
            <span className="tb-hamburger-line" />
            <span className="tb-hamburger-line" />
            <span className="tb-hamburger-line" />
          </button>

          {/* Brand */}
          <Link href="/" className="tb-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-dark.png" alt="Moveee" height={22} width={140} className="tb-brand-img tb-brand-img--light" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-light.png" alt="" aria-hidden="true" height={22} width={140} className="tb-brand-img tb-brand-img--dark" />
          </Link>

          {/* Primary nav — desktop only */}
          <nav className="tb-nav" aria-label="Main navigation">
            {NAV_MAIN.map((item) => (
              <Link key={item.href} href={item.href} className={`tb-nav-link${isActive(item.href) ? " active" : ""}`}>
                {item.label}
              </Link>
            ))}
            <a href="https://themoveee.com" target="_blank" rel="noopener noreferrer" className="tb-nav-link tb-nav-link--ext tb-nav-link--hide-md">
              Magazine
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7" /><path d="M7 7h10v10" /></svg>
            </a>
            {/* Spaces dropdown */}
            <div className="tb-spaces-wrap" ref={spacesRef}>
              <button
                type="button"
                className={`tb-nav-link tb-spaces-btn${spacesOpen ? " active" : ""}`}
                onClick={() => setSpacesOpen(v => !v)}
                aria-expanded={spacesOpen}
              >
                Spaces
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: spacesOpen ? "rotate(180deg)" : undefined, transition: "transform 0.15s" }}><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {spacesOpen && (
                <div className="tb-spaces-menu" role="menu">
                  {HUB_SPACES.map((hub) => (
                    <Link key={hub.slug} href={`/hub/${hub.slug}`} className="tb-spaces-hub-row" role="menuitem" onClick={() => setSpacesOpen(false)}>
                      <span className="tb-hub-dot" style={{ background: hub.color }} />
                      {hub.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Search pill — desktop only */}
          <button type="button" className="tb-search" onClick={() => setSearchOpen(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
            <span className="tb-search-label">Search discussions, people…</span>
            <kbd className="tb-search-kbd">⌘K</kbd>
          </button>

          {/* Right actions */}
          <div className="tb-right">
            {/* Search icon — mobile only */}
            <button type="button" className="tb-icon-btn tb-search-icon" onClick={() => setSearchOpen(true)} aria-label="Search">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
              </svg>
            </button>

            <NotificationBell />

            {status === "authenticated" && (
              <button type="button" className="tb-new-post-btn" onClick={() => openComposer("update")}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                New Post
              </button>
            )}

            {status === "authenticated" && user ? (
              <div className="tb-user-wrap" ref={menuRef}>
                <button
                  type="button"
                  className="tb-avatar"
                  onClick={() => setMenuOpen(v => !v)}
                  aria-expanded={menuOpen}
                  aria-label="User menu"
                >
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="" className="tb-avatar-img" />
                  ) : (
                    <span className="tb-avatar-initial">
                      {(user.displayName || user.name || user.username || "M").charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>
                {menuOpen && (
                  <div className="tb-user-menu" role="menu">
                    <div className="tb-user-header">
                      <div>
                        <div className="tb-user-name">{user.displayName || user.name}</div>
                        <div className="tb-user-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                      </div>
                      {user?.username && (
                        <a href={`https://themoveee.com/connect/${user.username}`} target="_blank" rel="noopener noreferrer" className="tb-user-profile-icon" aria-label="View public profile">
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
              </div>
            ) : status === "unauthenticated" ? (
              <>
                <button
                  type="button"
                  className="tb-btn-ghost"
                  onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="tb-btn-solid"
                  onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
                >
                  Join
                </button>
              </>
            ) : null}
          </div>
        </div>
      </header>

      {/* Single, globally-mounted SearchModal — receives opens from TopBar search button,
          ⌘K shortcut, and any page that calls openSearchModal() via the bus */}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
