"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import ComposerModal from "@/components/pulse/ComposerModal";
import type { ComposerTab, InitialQuote, InitialReview, InitialEntry } from "@/components/pulse/ComposerModal";
import { onOpenComposer, notifyComposerSuccess } from "@/lib/composerBus";
import ComposerSearchOverlay from "./ComposerSearchOverlay";
import PostSentToast from "./PostSentToast";
// Ensure ComposerModal styles are present on every page this FAB is mounted on
import "@/app/pulse-layout.css";
import "./compose-fab.css";

export default function ComposeFAB() {
  const { status } = useSession();
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ComposerTab>("review");
  const [prefillEntry, setPrefillEntry] = useState<InitialEntry | undefined>(undefined);
  const [prefillQuote, setPrefillQuote] = useState<InitialQuote | undefined>(undefined);
  const [prefillReview, setPrefillReview] = useState<InitialReview | undefined>(undefined);
  const [prefillHubId, setPrefillHubId] = useState<number | undefined>(undefined);
  const [hidden, setHidden] = useState(false);
  const [currentHubId, setCurrentHubId] = useState<number | undefined>(undefined);
  const lastYRef = useRef(0);

  // Resolve hub slug → hub ID whenever we're on a hub page
  useEffect(() => {
    const match = pathname.match(/^\/hub\/([^/]+)/);
    if (!match) { setCurrentHubId(undefined); return; }
    const slug = match[1];
    fetch(`/api/hub/slug/${slug}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => setCurrentHubId(data?.id ?? undefined))
      .catch(() => setCurrentHubId(undefined));
  }, [pathname]);

  // Listen to the global composer bus — any component site-wide can call
  // openComposer(tab, { initialQuote, initialReview }) to open this modal directly
  // (bypasses the search overlay, since the caller already knows what tab they want).
  useEffect(() => onOpenComposer(({ tab, initialQuote, initialReview, hubId }) => {
    setActiveTab(tab);
    setPrefillEntry(undefined);
    setPrefillQuote(initialQuote);
    setPrefillReview(initialReview);
    setPrefillHubId(hubId);
    setSearchOpen(false);
    setComposerOpen(true);
    setHidden(false);
  }), []);

  // Hide FAB on scroll-down, reveal on scroll-up
  useEffect(() => {
    let ticking = false;
    const handler = (e: Event) => {
      const el = e.target as HTMLElement | Document;
      const y = el === document ? window.scrollY : (el as HTMLElement).scrollTop ?? 0;
      if (!ticking) {
        requestAnimationFrame(() => {
          if (y > lastYRef.current + 8 && y > 60) {
            setHidden(true);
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

  function openSearch() {
    setSearchOpen(true);
    setHidden(false);
  }

  function handleSearchSelect(entry: InitialEntry) {
    setSearchOpen(false);
    setPrefillEntry(entry);
    setActiveTab("review");
    setPrefillQuote(undefined);
    setPrefillReview(undefined);
    setPrefillHubId(currentHubId);
    setComposerOpen(true);
  }

  function closeComposer() {
    setComposerOpen(false);
    setPrefillEntry(undefined);
    setPrefillQuote(undefined);
    setPrefillReview(undefined);
    setPrefillHubId(undefined);
  }

  // Mount modals on all pages where composing can be triggered (feed, hubs, profiles)
  const mountModals = status === "authenticated" && (
    pathname === "/feed" ||
    pathname.startsWith("/hub/") ||
    pathname.startsWith("/connect/")
  );
  // FAB button only shows on feed + hub pages, and hides while a modal is open
  const showFabBtn = mountModals && !searchOpen && !composerOpen &&
    (pathname === "/feed" || pathname.startsWith("/hub/"));

  return (
    <>
      {showFabBtn && (
        <div className={["cfab-wrap", hidden ? "cfab-wrap--hidden" : ""].filter(Boolean).join(" ")}>
          <button
            type="button"
            className="cfab-btn"
            onClick={openSearch}
            aria-label="New post"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          </button>
        </div>
      )}

      {mountModals && (
        <ComposerSearchOverlay
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onSelect={handleSearchSelect}
        />
      )}

      {mountModals && (
        <ComposerModal
          open={composerOpen}
          onClose={closeComposer}
          initialTab={activeTab}
          initialEntry={prefillEntry}
          initialQuote={prefillQuote}
          initialReview={prefillReview}
          hubId={prefillHubId}
          hideTabs={!prefillEntry}
          onSuccess={() => {
            closeComposer();
            notifyComposerSuccess(activeTab);
          }}
        />
      )}
      <PostSentToast />
    </>
  );
}
