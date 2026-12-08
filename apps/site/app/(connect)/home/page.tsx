import { Suspense } from "react";
import type { Metadata } from "next";
import { getWPData, GET_STORIES } from "@/lib/wp";
import { HomeView } from "./HomeView";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Home",
  description: "Discover trending culture — film, music, books, and places.",
};

const WP_REST = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

const REVIEW_TYPES = ["film-review", "book-review", "music-review", "place-review"];

const REVIEW_META_FIELDS = [
  "_template_type",
  "_film_title", "_film_cover_url", "_film_overall_rating", "_film_director",
  "_book_title", "_book_cover_url", "_book_overall_rating", "_book_author",
  "_music_title", "_music_cover_url", "_music_overall_rating", "_music_artist",
  "_location_name",
  "community_author_name", "community_author_username", "community_author_avatar",
  "community_image_url",
].join(",");

async function fetchLatestReviews(): Promise<any[]> {
  try {
    const res = await fetch(
      `${WP_REST}/wp-json/wp/v2/community-posts?per_page=12&orderby=date&order=desc` +
      `&_fields=id,slug,date,meta&meta_fields=${REVIEW_META_FIELDS}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const posts: any[] = await res.json().catch(() => []);
    return posts.filter((p) => REVIEW_TYPES.includes(p.meta?._template_type ?? ""));
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const OPT = { revalidate: 300 };

  const [editorialData, reviews] = await Promise.all([
    getWPData(GET_STORIES, { first: 20 }, OPT).catch(() => null),
    fetchLatestReviews(),
  ]);

  const editorial: any[] = editorialData?.posts?.nodes ?? [];

  return (
    <Suspense fallback={<div className="hv-loading">Loading…</div>}>
      <HomeView editorial={editorial} reviews={reviews} />
    </Suspense>
  );
}
