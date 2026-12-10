"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { onComposerSuccess } from "@/lib/composerBus";

export default function PostSentToast() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isHomepage = pathname === "/";

  useEffect(() => {
    return onComposerSuccess(() => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setVisible(true);
      timerRef.current = setTimeout(() => setVisible(false), 5000);
    });
  }, []);

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        top: 20,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "11px 16px",
        background: "var(--ink, #14110d)",
        color: "var(--paper, #f3ece0)",
        borderRadius: "var(--radius-2xl, 20px)",
        fontSize: "0.85rem",
        fontWeight: 600,
        letterSpacing: "0.01em",
        boxShadow: "0 4px 24px rgba(0,0,0,.35)",
        animation: "post-sent-toast-in .22s ease",
        whiteSpace: "nowrap",
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
        <polyline points="20 6 9 17 4 12" />
      </svg>
      <span>Your post was sent</span>
      {isHomepage && (
        <Link
          href="/feed"
          onClick={() => setVisible(false)}
          style={{
            color: "var(--paper, #f3ece0)",
            opacity: 0.72,
            textDecoration: "none",
            marginLeft: 2,
            borderBottom: "1px solid currentColor",
            lineHeight: 1.2,
          }}
        >
          View feed
        </Link>
      )}
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Dismiss"
        style={{
          background: "none",
          border: "none",
          color: "var(--paper, #f3ece0)",
          opacity: 0.5,
          cursor: "pointer",
          fontSize: "1rem",
          lineHeight: 1,
          padding: 0,
          marginLeft: 4,
        }}
      >
        ✕
      </button>
    </div>
  );
}
