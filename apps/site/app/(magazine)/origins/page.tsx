import OriginsLandingClient from "./OriginsLandingClient";
import "./origins-landing.css";

export const dynamic = "force-static";

export const metadata = {
  title: "Tour Origins — Moveee",
  description:
    "Vetted group travel experiences, curated short-stays, and a community of culture-first explorers. Join Tour Origins and travel with people who get it.",
};

export default function OriginsPage() {
  return <OriginsLandingClient />;
}
