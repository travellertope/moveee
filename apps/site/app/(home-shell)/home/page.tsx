import { Suspense } from "react";
import type { Metadata } from "next";
import { HomeView } from "./HomeView";
import { fetchRecentlyReviewed, type RecentlyReviewedEntry } from "@/lib/fetchRecentlyReviewed";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Home",
  description: "Discover trending culture — film, music, books, and places.",
};

// Transform a RecentlyReviewedEntry into the WP-post meta shape HomeView expects.
// Card hrefs point to /directory/[slug] since we don't have the community post slug.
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

export async function fetchHomeReviews(): Promise<any[]> {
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
