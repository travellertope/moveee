"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import { onOpenSearchModal } from "@/lib/searchModalBus";
import SearchModal from "@/components/SearchModal";
import NotificationBell from "@/components/NotificationBell";
import ComposerModal from "@/components/pulse/ComposerModal";
// TopBar renders the global "New Post" trigger on every page (it's mounted
// once in (connect)/layout.tsx), so ComposerModal can open from a page that
// never itself imports pulse-layout.css — the stylesheet holding every
// cm-* class the modal's markup uses. Without it the modal renders as
// completely unstyled raw text (same root cause as the earlier homepage
// ComposerModal bug, now hit again from an event page's "New Post" button).
// Importing it here, at the one place that always renders the modal,
// fixes it for every page at once instead of patching page by page.
import "@/app/pulse-layout.css";
import "./top-bar.css";

export default function TopBar() {
  const { data: session, status } = useSession();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const user = session?.user as any;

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
            <img
              src="https://mltvzlykp9yb.i.optimole.com/cb:k_0z.862/w:920/h:144/q:mauto/f:best/https://cms.themoveee.com/wp-content/uploads/2024/04/logo-1-e1713978527703.png"
              alt="Moveee"
              height={22}
              width={140}
              className="tb-brand-img"
            />
          </Link>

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
              <button type="button" className="tb-new-post-btn" onClick={() => setComposerOpen(true)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span>New Post</span>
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
                    <div className="tb-user-name">{user.displayName || user.name}</div>
                    <div className="tb-user-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                    <div className="tb-user-divider" />
                    <Link href="/member" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Dashboard</Link>
                    <Link href="/member/wallet" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Wallet</Link>
                    <Link href="/member/analytics" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Analytics</Link>
                    <Link href="/member/analytics#referrals" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Referrals</Link>
                    {user?.tier === "patron" && (
                      <Link href="/member/events" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>My Events</Link>
                    )}
                    <Link href="/member/settings" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Settings</Link>
                    {user?.isVendor && (
                      <Link href="/vendor/dashboard" className="tb-user-item" role="menuitem" onClick={() => setMenuOpen(false)}>Vendor Dashboard</Link>
                    )}
                    <div className="tb-user-divider" />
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
      <ComposerModal open={composerOpen} onClose={() => setComposerOpen(false)} />
    </>
  );
}
