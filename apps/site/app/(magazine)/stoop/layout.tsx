import type { Metadata } from "next";
import MoveeeTopBar from "@/components/MoveeeTopBar";
import "./stoop.css";

export const metadata: Metadata = {
  title: "Stoop | Moveee",
  description:
    "Stoop brings together a small group of people near you to meet in person every week — to connect and engage with culture. Free to join, open to everyone.",
  openGraph: {
    siteName: "Moveee",
    type: "website",
    title: "Stoop",
    description: "A small group of people near you, meeting every week.",
  },
};

export default function StoopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ paddingTop: "var(--topbar-h)" }}>
      <MoveeeTopBar />
      {children}
    </div>
  );
}
