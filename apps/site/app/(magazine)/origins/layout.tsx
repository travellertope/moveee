import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import MoveeeTopBar from "@/components/MoveeeTopBar";

// Plus Jakarta Sans: variable weight font (no weight param = full variable range)
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-ori-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Moveee Origins — Moveee",
  description:
    "Vetted group travel experiences, curated short-stays, and a community of culture-first explorers. Join Moveee Origins by The Moveee.",
  openGraph: {
    siteName: "Moveee",
    type: "website",
    title: "Moveee Origins",
    description: "Vetted travel experiences with Pay Small-Small installments.",
  },
};

export default function OriginsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`ori-root ${plusJakarta.variable}`} style={{ paddingTop: "var(--topbar-h)" }}>
      <MoveeeTopBar />
      {children}
    </div>
  );
}
