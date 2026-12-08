import { Suspense } from "react";
import type { Metadata } from "next";
import { HomeView } from "./HomeView";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Home",
  description: "Discover trending culture — film, music, books, and places.",
};

const WP_REST = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

const META_FIELDS = [
  "_template_type",
  "_film_title", "_film_cover_url", "_film_overall_rating", "_film_director",
  "_book_title", "_book_cover_url", "_book_overall_rating", "_book_author",
  "_music_title", "_music_cover_url", "_music_overall_rating", "_music_artist",
  "_location_name",
  "_linked_directory_id", "_linked_directory_slug",
  "community_author_name", "community_author_username", "community_author_avatar",
  "community_image_url",
  "reaction_love", "reaction_fire", "reaction_clap",
].join(",");

export async function fetchHomeReviews(): Promise<any[]> {
  try {
    const res = await fetch(
      `${WP_REST}/wp-json/wp/v2/community-posts?per_page=20&orderby=date&order=desc` +
      `&_fields=id,slug,date,excerpt,meta,comment_count&meta_fields=${META_FIELDS}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const posts: any[] = await res.json().catch(() => []);
    // Only surface review-type posts
    return posts.filter((p) =>
      (p.meta?._template_type ?? "").endsWith("-review")
    );
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const reviews = await fetchHomeReviews();

  return (
    <Suspense fallback={<div className="hv-loading">Loading…</div>}>
      <HomeView reviews={reviews} />
    </Suspense>
  );
}
