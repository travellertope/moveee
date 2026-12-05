import OriginsLandingClient from "./OriginsLandingClient";
import "./origins-landing.css";
import { getOriginsTours, getOriginsStays, getOriginsJournalPieces } from "@/lib/wp";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Moveee Origins — Moveee",
  description:
    "Vetted group travel experiences, curated short-stays, and a community of culture-first explorers. Join Moveee Origins and travel with people who get it.",
};

export default async function OriginsPage() {
  const [tours, stays, journalPosts] = await Promise.all([
    getOriginsTours(20),
    getOriginsStays(20),
    getOriginsJournalPieces(6),
  ]);

  return (
    <OriginsLandingClient
      tours={tours}
      stays={stays}
      journalPosts={journalPosts}
    />
  );
}
