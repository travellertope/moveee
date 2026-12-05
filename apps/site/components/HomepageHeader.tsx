"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "next-auth/react";
import SearchOverlay from "./SearchOverlay";

export default function HomepageHeader() {
  const { data: session, status } = useSession();
  const [searchOpen, setSearchOpen] = useState(false);
  const user = (session?.user as any) ?? null;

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

            {/* Bell */}
            <button
              className="hpv3-topbar-icon hpv3-topbar-bell"
              aria-label="Notifications"
              onClick={() => window.dispatchEvent(new CustomEvent("open-notifications"))}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span className="hpv3-topbar-bell-dot" aria-hidden="true" />
            </button>

            {/* Avatar */}
            <button
              className="hpv3-topbar-avatar"
              aria-label="Account"
              onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
            >
              {status === "authenticated" && user ? (
                user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name ?? "avatar"}
                    style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                  />
                ) : (
                  <span>{(user.name || user.username || "M").charAt(0).toUpperCase()}</span>
                )
              ) : (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="5.5" r="2.75" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M2.5 14c0-2.76 2.46-5 5.5-5s5.5 2.24 5.5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
