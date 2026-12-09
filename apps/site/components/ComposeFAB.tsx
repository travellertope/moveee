"use client";

import { useState, useEffect, useRef, type ReactNode, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import ComposerModal from "@/components/pulse/ComposerModal";
import type { ComposerTab, InitialQuote, InitialReview } from "@/components/pulse/ComposerModal";
import { onOpenComposer, notifyComposerSuccess } from "@/lib/composerBus";
import PostSentToast from "./PostSentToast";
// Ensure ComposerModal styles are present on every page this FAB is mounted on
import "@/app/pulse-layout.css";
import "./compose-fab.css";

const TYPES: { tab: ComposerTab; label: string; color: string; bg: string; icon: ReactNode }[] = [
  {
    tab: "review", label: "Log", color: "#b38238", bg: "#fff8ed",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  },
  {
    tab: "update", label: "Update", color: "#3a6ea8", bg: "#edf4ff",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>,
  },
  {
    tab: "art", label: "Project", color: "#2a7a58", bg: "#edfaf4",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  },
  {
    tab: "poll", label: "Poll", color: "#555555", bg: "#f4f4f4",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  },
  {
    tab: "quote", label: "Quote", color: "#7c4dbc", bg: "#f3edff",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>,
  },
  {
    tab: "itinerary", label: "Itinerary", color: "#2d6a4f", bg: "#f0fbf5",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.4 7.05 11.5 7.35 11.76a1 1 0 0 0 1.3 0C13 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/></svg>,
  },
  {
    tab: "event", label: "Event", color: "#7a241c", bg: "#fff0ed",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  },
];

export default function ComposeFAB() {
  const { status } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ComposerTab>("review");
  const [prefillQuote, setPrefillQuote] = useState<InitialQuote | undefined>(undefined);
  const [prefillReview, setPrefillReview] = useState<InitialReview | undefined>(undefined);
  const [prefillHubId, setPrefillHubId] = useState<number | undefined>(undefined);
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);

  // Listen to the global composer bus — any component site-wide can call
  // openComposer(tab, { initialQuote, initialReview }) to open this modal.
  useEffect(() => onOpenComposer(({ tab, initialQuote, initialReview, hubId }) => {
    setActiveTab(tab);
    setPrefillQuote(initialQuote);
    setPrefillReview(initialReview);
    setPrefillHubId(hubId);
    setComposerOpen(true);
    setMenuOpen(false);
    setHidden(false);
  }), []);

  // Capture scroll from any scrollable container on the page
  useEffect(() => {
    let ticking = false;
    const handler = (e: Event) => {
      const el = e.target as HTMLElement | Document;
      const y = el === document ? window.scrollY : (el as HTMLElement).scrollTop ?? 0;
      if (!ticking) {
        requestAnimationFrame(() => {
          if (y > lastYRef.current + 8 && y > 60) {
            setHidden(true);
            setMenuOpen(false);
          } else if (y < lastYRef.current - 8) {
            setHidden(false);
          }
          lastYRef.current = y;
          ticking = false;
        });
        ticking = true;
      }
    };
    document.addEventListener("scroll", handler, true);
    return () => document.removeEventListener("scroll", handler, true);
  }, []);

  if (status !== "authenticated") return null;

  function pick(tab: ComposerTab) {
    setMenuOpen(false);
    setActiveTab(tab);
    setPrefillQuote(undefined);
    setPrefillReview(undefined);
    setPrefillHubId(undefined);
    setComposerOpen(true);
  }

  return (
    <>
      {menuOpen && (
        <div
          className="cfab-backdrop"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <div
        className={[
          "cfab-wrap",
          hidden ? "cfab-wrap--hidden" : "",
          menuOpen ? "cfab-wrap--open" : "",
        ].filter(Boolean).join(" ")}
      >
        <div className="cfab-items" role="menu" aria-label="Choose post type">
          {TYPES.map((t, i) => (
            <div
              key={t.tab}
              className="cfab-item"
              style={{ "--i": i } as CSSProperties}
              role="menuitem"
            >
              <span className="cfab-item-label">{t.label}</span>
              <button
                type="button"
                className="cfab-item-btn"
                style={{ background: t.bg, color: t.color }}
                onClick={() => pick(t.tab)}
                aria-label={`New ${t.label} post`}
                tabIndex={menuOpen ? 0 : -1}
              >
                {t.icon}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="cfab-btn"
          onClick={() => setMenuOpen(v => !v)}
          aria-label="New post"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>

      <ComposerModal
        open={composerOpen}
        onClose={() => { setComposerOpen(false); setPrefillQuote(undefined); setPrefillReview(undefined); setPrefillHubId(undefined); }}
        initialTab={activeTab}
        initialQuote={prefillQuote}
        initialReview={prefillReview}
        hubId={prefillHubId}
        hideTabs
        onSuccess={() => {
          setComposerOpen(false);
          setPrefillQuote(undefined);
          setPrefillReview(undefined);
          setPrefillHubId(undefined);
          notifyComposerSuccess(activeTab);
        }}
      />
      <PostSentToast />
    </>
  );
}
