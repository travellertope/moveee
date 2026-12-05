"use client";

import Link from "next/link";
import { useState, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";
import SearchOverlay from "./SearchOverlay";
import NotificationBell from "@/components/NotificationBell";

const CONNECT_URL = "https://themoveee.com";

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16" height="16" viewBox="0 0 16 16" fill="none"
      style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .3s" }}
    >
      <path d="M2 5h12M2 11h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default function HomepageHeader() {
  const { data: session, status } = useSession();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const user = (session?.user as any) ?? null;

  const handleSignOut = useCallback(async () => {
    setMenuOpen(false);
    await signOut({ redirect: false });
  }, []);

  return (
    <>
      <header className="hpv3-topbar">
        <div className="wrap hpv3-topbar-inner">
          {/* Brand */}
          <div className="hpv3-topbar-left">
            <Link href="/" className="hpv3-topbar-brand" aria-label="Moveee home">
              <img src="/logo-black.png" alt="Moveee" className="hpv3-topbar-logo hpv3-topbar-logo--light" />
              <img src="/logo-white.png" alt="" aria-hidden="true" className="hpv3-topbar-logo hpv3-topbar-logo--dark" />
            </Link>
            <nav className="hpv3-topbar-nav" aria-label="Homepage navigation">
              <Link href="/directory" className="hpv3-topbar-navlink">Discover</Link>
              <Link href="/magazine"  className="hpv3-topbar-navlink">Magazine</Link>
              <Link href="#takes"     className="hpv3-topbar-navlink">Reviews</Link>
              <Link href="/stoop"     className="hpv3-topbar-navlink">Stoop IRL</Link>
            </nav>
          </div>

          {/* Right actions */}
          <div className="hpv3-topbar-right">
            {/* Search pill */}
            <button
              className="hpv3-topbar-search"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
            >
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.4" />
                <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <span className="hpv3-topbar-search-label">Search film, music, books…</span>
            </button>

            {/* Notification bell — uses the shared component with its own panel */}
            <NotificationBell />

            {/* Avatar — profile link when authenticated, auth modal otherwise */}
            {status === "authenticated" && user ? (
              <Link
                href={user.username ? `/connect/${user.username}` : `${CONNECT_URL}/member`}
                className="hpv3-topbar-avatar"
                aria-label="My profile"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name ?? "avatar"}
                    style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                  />
                ) : (
                  <span>{(user.name || user.username || "M").charAt(0).toUpperCase()}</span>
                )}
              </Link>
            ) : (
              <button
                className="hpv3-topbar-avatar"
                aria-label="Sign in"
                onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="5.5" r="2.75" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M2.5 14c0-2.76 2.46-5 5.5-5s5.5 2.24 5.5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              </button>
            )}

            {/* Hamburger */}
            <button
              className="hpv3-topbar-icon hpv3-topbar-hamburger"
              aria-label="Menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <MenuIcon open={menuOpen} />
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen menu overlay — same structure as the main site header */}
      <div className={`menu-overlay${menuOpen ? " is-open" : ""}`}>
        <div className="menu-overlay-bar">
          <button className="toolbar-icon" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <CloseIcon />
          </button>
          <Link href="/" className="toolbar-logo" onClick={() => setMenuOpen(false)}>
            <img src="/logo-black.png" alt="Moveee" className="toolbar-logo-img toolbar-logo-img--light" />
            <img src="/logo-white.png" alt="" aria-hidden="true" className="toolbar-logo-img toolbar-logo-img--dark" />
          </Link>
          <span />
        </div>

        <div className="menu-overlay-body">
          <div className="menu-grid">
            {/* Nav */}
            <div className="menu-nav-col">
              <nav className="menu-nav-list">
                <a href={CONNECT_URL}>Feed</a>
                <Link href="/stoop"     onClick={() => setMenuOpen(false)}>Stoop</Link>
                <Link href="/magazine"  onClick={() => setMenuOpen(false)}>Magazine</Link>
                <Link href="/literary"  onClick={() => setMenuOpen(false)}>Literary</Link>
                <Link href="/origins"   onClick={() => setMenuOpen(false)}>Origins</Link>
                <Link href="/lifestyle" onClick={() => setMenuOpen(false)}>Lifestyle</Link>
              </nav>
            </div>

            {/* Account */}
            <div className="menu-account-col">
              {status === "authenticated" && user ? (
                <div className="menu-account-card">
                  <div className="menu-account-id">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name ?? "avatar"} className="menu-account-avatar" />
                    ) : (
                      <span className="menu-account-avatar menu-account-avatar--initial">
                        {(user.name || user.username || "M").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <div className="menu-account-name">{user.displayName || user.name}</div>
                      <div className="menu-account-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                    </div>
                  </div>
                  <div className="menu-account-links">
                    <a href={`${CONNECT_URL}/member`}>My Dashboard</a>
                    <a href={`${CONNECT_URL}/feed`}>Feed</a>
                    <a href={`${CONNECT_URL}/member/wallet`}>Wallet</a>
                    <a href={`${CONNECT_URL}/member/settings`}>Settings</a>
                    <button className="danger" onClick={handleSignOut}>Sign Out</button>
                  </div>
                </div>
              ) : status === "unauthenticated" ? (
                <div className="menu-account-card menu-account-card--guest">
                  <p className="menu-account-guest-copy">Join Moveee to post, earn Culture Credits, and unlock Pro perks.</p>
                  <button
                    type="button"
                    className="menu-guest-btn menu-guest-btn--primary"
                    onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                  >
                    Join →
                  </button>
                  <button
                    type="button"
                    className="menu-guest-btn"
                    onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                  >
                    Sign in
                  </button>
                </div>
              ) : (
                <div className="menu-account-card menu-account-card--loading" />
              )}
            </div>

            {/* Lifestyle shop teaser */}
            <div className="menu-feature-col">
              <Link href="/lifestyle" className="menu-feature-card menu-feature-card--fallback" onClick={() => setMenuOpen(false)}>
                <div className="menu-feature-info">
                  <p className="menu-feature-title">Visit The Moveee Lifestyle</p>
                </div>
                <span className="menu-feature-cta">Browse →</span>
              </Link>
            </div>
          </div>
        </div>
        <div className="menu-overlay-foot">Best in Culture</div>
      </div>

      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
