"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";
import "./home-header.css";

const NAV = [
  { href: "/home",                        label: "Home"    },
  { href: "/feed",                        label: "Feed",   dot: true },
  { href: "/magazine/series/culture-edits", label: "Lists"   },
  { href: "/hub",                         label: "Hubs"    },
] as const;

function SunIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export default function HomeHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { data: session, status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const user = session?.user as any;

  // Close on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  // Close on Escape
  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  async function handleSignOut() {
    setMenuOpen(false);
    try { await fetch("/api/auth/clear-cookies", { method: "POST" }); } catch {}
    signOut({ callbackUrl: "/login" });
  }

  return (
    <header className="hh-bar">
      {/* Nav links */}
      <nav className="hh-nav" aria-label="Main navigation">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`hh-nav-link${pathname === n.href || (n.href !== "/home" && pathname.startsWith(n.href)) ? " hh-nav-link--active" : ""}`}
          >
            {n.label}
            {"dot" in n && n.dot && <span className="hh-nav-dot" aria-hidden="true" />}
          </Link>
        ))}
      </nav>

      {/* Right controls */}
      <div className="hh-right">
        {/* Theme toggle */}
        <button
          type="button"
          className="hh-theme-btn"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>

        {/* Avatar + dropdown */}
        {status === "authenticated" && user ? (
          <div className="hh-avatar-wrap" ref={menuRef}>
            <button
              type="button"
              className="hh-avatar-btn"
              onClick={() => setMenuOpen(v => !v)}
              aria-expanded={menuOpen}
              aria-haspopup="true"
              aria-label="Open profile menu"
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="hh-avatar-img" />
              ) : (
                <span className="hh-avatar-initial">
                  {(user.displayName || user.name || user.username || "M").charAt(0).toUpperCase()}
                </span>
              )}
            </button>

            {menuOpen && (
              <div className="hh-dropdown" role="menu">
                <div className="hh-dropdown-header">
                  <div className="hh-dropdown-name">{user.displayName || user.name}</div>
                  <div className="hh-dropdown-tier">
                    @{user.username} · {user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}
                  </div>
                </div>

                {user.username && (
                  <Link href={`/connect/${user.username}`} className="hh-dropdown-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                    My profile
                  </Link>
                )}
                {user.username && (
                  <Link href={`/connect/${user.username}?tab=shelf`} className="hh-dropdown-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
                    My shelf
                  </Link>
                )}
                <Link href="/member" className="hh-dropdown-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
                  Dashboard
                </Link>
                <Link href="/member/settings" className="hh-dropdown-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
                  Settings
                </Link>

                <div className="hh-dropdown-divider" />

                <button className="hh-dropdown-item hh-dropdown-item--danger" role="menuitem" onClick={handleSignOut}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : status === "unauthenticated" ? (
          <button
            type="button"
            className="hh-nav-link"
            onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
          >
            Sign in
          </button>
        ) : null}
      </div>
    </header>
  );
}
