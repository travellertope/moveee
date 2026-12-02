"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
import DiscoverBrowser, { type DiscoverEntry } from "@/components/DiscoverBrowser";
import { openComposer } from "@/lib/composerBus";

const QuickLogModal = dynamic(() => import("@/components/QuickLogModal"), { ssr: false });

type ReviewSubtype = "place" | "food" | "book" | "film" | "music";

const REVIEW_SUBTYPES: Partial<Record<string, ReviewSubtype>> = {
  place: "place",
  food: "food",
  book: "book",
  album: "music",
  film: "film",
  "tv-series": "film",
};

interface ReviewTarget {
  entry: DiscoverEntry;
  subtype: ReviewSubtype;
}

interface LogTarget {
  id: number;
  title: string;
  thumbnail: string | null;
}

interface Props {
  initialType?: string | null;
  initialRegion?: string | null;
  viewerInterests?: string[];
}

export default function DiscoverPageClient({ initialType, initialRegion, viewerInterests }: Props) {
  const { data: session } = useSession();
  const [pendingReview, setPendingReview] = useState<ReviewTarget | null>(null);
  const [logTarget, setLogTarget] = useState<LogTarget | null>(null);

  function buildInitialReview(target: ReviewTarget) {
    return { subtype: target.subtype, entry: { id: target.entry.id, title: target.entry.title, slug: target.entry.slug, thumbnail: target.entry.thumbnail, city: target.entry.city } };
  }

  useEffect(() => {
    if (session && pendingReview) {
      openComposer("review", { initialReview: buildInitialReview(pendingReview) });
      setPendingReview(null);
    }
  }, [session, pendingReview]);

  function handleReview(entry: DiscoverEntry) {
    const subtype = REVIEW_SUBTYPES[entry.type] ?? "place";
    if (!session) {
      setPendingReview({ entry, subtype });
      window.dispatchEvent(new Event("open-auth-modal"));
      return;
    }
    openComposer("review", { initialReview: buildInitialReview({ entry, subtype }) });
  }

  function handleLog(entry: DiscoverEntry) {
    setLogTarget({ id: entry.id, title: entry.title, thumbnail: entry.thumbnail ?? null });
  }

  return (
    <>
      <DiscoverBrowser
        initialType={initialType}
        initialRegion={initialRegion}
        viewerInterests={viewerInterests}
        onReview={handleReview}
        onLog={handleLog}
      />

      <QuickLogModal
        entry={logTarget}
        isLoggedIn={!!session}
        onClose={() => setLogTarget(null)}
      />
    </>
  );
}
