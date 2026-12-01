import React from "react";
import LifestyleLandingClient from "./LifestyleLandingClient";
import { Metadata } from "next";

export const dynamic = 'force-dynamic';

const LIFESTYLE_TITLE = "The Moveee Lifestyle";
const LIFESTYLE_DESC =
  "A physical space for people who live for culture — a shop of things worth owning, a café counter, and weekly gatherings around books, film, and music. Open in Akure.";

export const metadata: Metadata = {
  title: { absolute: LIFESTYLE_TITLE },
  description: LIFESTYLE_DESC,
  alternates: { canonical: "https://themoveee.com/lifestyle" },
  openGraph: {
    title: LIFESTYLE_TITLE,
    description: LIFESTYLE_DESC,
    url: "https://themoveee.com/lifestyle",
    siteName: "Moveee Magazine",
    type: "website",
    images: [{ url: "/og-fallback.png", width: 1200, height: 630, alt: LIFESTYLE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@moveeemedia",
    creator: "@moveeemedia",
    title: LIFESTYLE_TITLE,
    description: LIFESTYLE_DESC,
  },
};

export default function LifestyleLandingPage() {
  return <LifestyleLandingClient />;
}
