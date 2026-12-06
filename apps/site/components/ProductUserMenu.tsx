"use client";

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import { useSession, signOut } from "next-auth/react";

const CONNECT_URL = "https://themoveee.com";

interface ProductUserMenuProps {
  /** Extra link shown after "My Dashboard" — e.g. a product-specific dashboard */
  extraLink?: { label: string; href: string };
  /** CSS class added to the root wrapper */
  className?: string;
  /** Label used on the sign-in button when no session (default: "Sign in") */
  signInLabel?: string;
  /** CSS class added to the sign-in button */
  signInClassName?: string;
}

export default function ProductUserMenu({
  extraLink,
  className,
  signInLabel = "Sign in",
  signInClassName,
}: ProductUserMenuProps) {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Reposition dropdown if it overflows the left edge of the viewport
  useLayoutEffect(() => {
    if (!open || !dropdownRef.current) return;
    const el = dropdownRef.current;
    el.style.left = "";
    el.style.right = "";
    const rect = el.getBoundingClientRect();
    if (rect.left < 8) {
      el.style.left = "0";
      el.style.right = "auto";
    }
  }, [open]);

  const handleSignOut = useCallback(async () => {
    setOpen(false);
    try { await fetch("/api/auth/clear-cookies", { method: "POST" }); } catch {}
    signOut({ callbackUrl: CONNECT_URL + "/" });
  }, []);

  if (status === "loading") return <span className="pum-loading" aria-hidden="true" />;

  const user = session?.user as any;

  if (!user) {
    return (
      <button
        type="button"
        className={`pum-signin-btn${signInClassName ? ` ${signInClassName}` : ""}`}
        onClick={() => window.dispatchEvent(new Event("open-auth-modal"))}
      >
        {signInLabel}
      </button>
    );
  }

  const initial = (user.name || user.username || "M").charAt(0).toUpperCase();
  const displayName = user.displayName || user.name || user.username || "Member";
  const tierLabel = user.tier === "patron" ? "Moveee Pro" : user.tier === "lit" ? "Moveee Lit" : "Moveee Citizen";

  return (
    <div ref={ref} className={`pum-wrap${className ? ` ${className}` : ""}`}>
      <button
        type="button"
        className="pum-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.name ?? ""} className="pum-avatar" />
        ) : (
          <span className="pum-initial" aria-hidden="true">{initial}</span>
        )}
      </button>

      {open && (
        <div ref={dropdownRef} className="pum-dropdown" role="dialog" aria-label="Account menu">
          <div className="pum-id">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="pum-id-avatar" />
            ) : (
              <span className="pum-id-avatar pum-id-avatar--initial" aria-hidden="true">{initial}</span>
            )}
            <div className="pum-id-text">
              <div className="pum-name">{displayName}</div>
              <div className="pum-tier">{tierLabel}</div>
            </div>
          </div>
          <div className="pum-links">
            <a href={`${CONNECT_URL}/member`} onClick={() => setOpen(false)}>My Dashboard</a>
            {extraLink && (
              <a href={extraLink.href} onClick={() => setOpen(false)}>{extraLink.label}</a>
            )}
            <a href={`${CONNECT_URL}/feed`} onClick={() => setOpen(false)}>Feed</a>
            <a href={`${CONNECT_URL}/member/settings`} onClick={() => setOpen(false)}>Settings</a>
            <button type="button" className="pum-signout" onClick={handleSignOut}>Sign Out</button>
          </div>
        </div>
      )}
    </div>
  );
}
