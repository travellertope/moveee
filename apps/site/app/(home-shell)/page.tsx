import { Suspense } from "react";
import type { Metadata } from "next";
import { HomeView } from "./home/HomeView";
import { fetchRecentlyReviewed, type RecentlyReviewedEntry } from "@/lib/fetchRecentlyReviewed";
import "./home/home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moveee Magazine — Best in Culture",
  description: "An independent magazine and community for people who live for culture — music, film, art, food, travel, and ideas.",
  alternates: { canonical: "https://themoveee.com/" },
  openGraph: {
    title: "Moveee Magazine — Best in Culture",
    description: "An independent magazine and community for people who live for culture — music, film, art, food, travel, and ideas.",
    url: "https://themoveee.com/",
    siteName: "Moveee Magazine",
    type: "website",
    images: [{ url: "/og-fallback.png", width: 1200, height: 630, alt: "Moveee Magazine" }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@moveeemedia",
    creator: "@moveeemedia",
    title: "Moveee Magazine — Best in Culture",
    description: "An independent magazine and community for people who live for culture — music, film, art, food, travel, and ideas.",
  },
};

function rrEntryToPost(entry: RecentlyReviewedEntry, type: "film" | "music" | "book" | "place"): any {
  const review = entry.recentReview;
  const meta: Record<string, unknown> = {
    _template_type: `${type}-review`,
    _linked_directory_id: entry.id,
    _linked_directory_slug: entry.slug,
    community_author_name: review.reviewerName ?? "Someone",
    community_author_username: review.reviewerUsername ?? "",
    community_author_avatar: review.reviewerAvatar ?? null,
    _review_count: entry.reviewCount ?? 0,
    reaction_love: 0, reaction_fire: 0, reaction_clap: 0,
  };
  if (type === "film") {
    meta._film_title = entry.title;
    meta._film_director = entry.creator ?? "";
    meta._film_cover_url = entry.thumbnail ?? "";
    meta._film_overall_rating = review.rating;
  } else if (type === "music") {
    meta._music_title = entry.title;
    meta._music_artist = entry.creator ?? "";
    meta._music_cover_url = entry.thumbnail ?? "";
    meta._music_overall_rating = review.rating;
  } else if (type === "book") {
    meta._book_title = entry.title;
    meta._book_author = entry.creator ?? "";
    meta._book_cover_url = entry.thumbnail ?? "";
    meta._book_overall_rating = review.rating;
  } else {
    meta._location_name = entry.title;
    meta.community_image_url = entry.thumbnail ?? "";
  }
  return {
    id: `dir-${entry.id}`,
    slug: entry.slug,
    meta,
    content: { rendered: review.excerpt ?? "" },
    excerpt: { rendered: review.excerpt ?? "" },
    title: { rendered: entry.title },
  };
}

async function fetchHomeReviews(): Promise<any[]> {
  const data = await fetchRecentlyReviewed();
  const posts: any[] = [];
  for (const entry of data.film)  posts.push(rrEntryToPost(entry, "film"));
  for (const entry of data.music) posts.push(rrEntryToPost(entry, "music"));
  for (const entry of data.book)  posts.push(rrEntryToPost(entry, "book"));
  for (const entry of data.place) posts.push(rrEntryToPost(entry, "place"));
  return posts;
}

export default async function HomePage() {
  const reviews = await fetchHomeReviews();

  return (
    <Suspense fallback={<div className="hv-loading">Loading…</div>}>
      <HomeView reviews={reviews} />
    </Suspense>
  );
}
