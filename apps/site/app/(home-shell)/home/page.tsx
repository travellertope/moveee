import { Suspense } from "react";
import type { Metadata } from "next";
import { HomeView } from "./HomeView";
import "./home.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Home",
  description: "Discover trending culture — film, music, books, and places.",
};

const WP_BASE = `${process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com"}/wp-json/wp/v2`;

// Same meta_fields as unified-feed.ts so the meta shape matches what HomeView expects
const META_FIELDS = "community_author_name,community_author_id,community_author_username,community_author_avatar,community_image_url,reaction_love,reaction_fire,reaction_clap,_template_type,_linked_directory_id,_linked_directory_slug,_star_rating,_location_name,_book_title,_book_author,_book_overall_rating,_book_cover_url,_music_title,_music_artist,_music_overall_rating,_music_cover_url,_film_title,_film_director,_film_overall_rating,_film_cover_url";

export async function fetchHomeReviews(): Promise<any[]> {
  try {
    const res = await fetch(
      `${WP_BASE}/community-posts?per_page=30&orderby=date&order=desc` +
      `&_fields=id,slug,date,title,content,meta,comment_count` +
      `&meta_fields=${META_FIELDS}`,
      { next: { revalidate: 300, tags: ["community-posts"] } }
    );
    if (!res.ok) return [];
    const posts: any[] = await res.json().catch(() => []);
    // Filter to review posts. Prefer _template_type but fall back to checking
    // review-specific meta fields — _template_type may be absent when the
    // meta_fields REST param is not processed server-side.
    return posts.filter((p) => {
      const m = p.meta ?? {};
      if (m._template_type) return String(m._template_type).endsWith("-review");
      return !!(m._film_title || m._book_title || m._music_title || m._location_name);
    });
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
