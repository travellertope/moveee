"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import ComposerModal from "@/components/pulse/ComposerModal";
import type { ComposerTab, InitialQuote, InitialReview } from "@/components/pulse/ComposerModal";
import { onOpenComposer, notifyComposerSuccess } from "@/lib/composerBus";
import PostSentToast from "./PostSentToast";
// Ensure ComposerModal styles are present on every page this FAB is mounted on
import "@/app/pulse-layout.css";
import "./compose-fab.css";

export default function ComposeFAB() {
  const { status } = useSession();
  const pathname = usePathname();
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

  function open() {
    setActiveTab("review");
    setPrefillQuote(undefined);
    setPrefillReview(undefined);
    setPrefillHubId(undefined);
    setComposerOpen(true);
  }

  // The FAB button + modal only appear for logged-in users outside the homepage
  // (homepage has its own composer entry point; desktop hides the FAB via CSS)
  const showFab = status === "authenticated" && pathname !== "/";

  return (
    <>
      {showFab && (
        <div className={["cfab-wrap", hidden ? "cfab-wrap--hidden" : ""].filter(Boolean).join(" ")}>
          <button
            type="button"
            className="cfab-btn"
            onClick={open}
            aria-label="New post"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <line x1="12" y1="5" x2="12" y2="19"/>
              <line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
          </button>
        </div>
      )}

      {showFab && (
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
      )}
      <PostSentToast />
    </>
  );
}
