import React from "react";
import { decodeHtml } from "@/lib/decode-html";
import { type EditionSlug } from "@/lib/editions";
import { fetchHomepageData } from "@/lib/fetchHomepageData";
import { getMagazineSections, getNewslettersWithFallback } from "@/lib/wp";
import { fetchTrendingDirectory, type TrendingCategory } from "@/lib/fetchTrendingDirectory";
import { fetchRecentlyReviewed } from "@/lib/fetchRecentlyReviewed";
import type { RecentlyReviewedByType } from "@/lib/fetchRecentlyReviewed";
import HomepageHeader from "@/components/HomepageHeader";
import HomepageHeroCompact, { type MosaicEntry } from "@/components/HomepageHeroCompact";
import HomepageMagazineBento from "@/components/HomepageMagazineBento";
import HomepageDiscoveryV3, { HomepageRecentSection } from "@/components/HomepageDiscoveryV3";

interface HomeSections {
  coverStory: any;
  carouselStories: any[];
  featuredPool: any[];
  shopProducts: any[];
  portraitStories: any[];
  editorialStories: any[];
  digestStories: any[];
  opinionStories: any[];
  featureStory: any | null;
  kafartStories: any[];
  trendingCategories: TrendingCategory[];
  recentlyReviewed: RecentlyReviewedByType;
}

const EMPTY: HomeSections = {
  coverStory: null,
  carouselStories: [],
  featuredPool: [],
  shopProducts: [],
  portraitStories: [],
  editorialStories: [],
  digestStories: [],
  opinionStories: [],
  featureStory: null,
  kafartStories: [],
  trendingCategories: [],
  recentlyReviewed: { film: [], music: [], book: [], place: [] },
};

async function loadHomeSections(edition: EditionSlug): Promise<HomeSections> {
  try {
    const [homepageData, sections, newsletters, trendingCategories, recentlyReviewed] = await Promise.all([
      fetchHomepageData(),
      getMagazineSections("global"),
      getNewslettersWithFallback(10).catch(() => []),
      fetchTrendingDirectory().catch(() => []),
      fetchRecentlyReviewed().catch(() => ({ film: [], music: [], book: [], place: [] })),
    ]);

    const { coverStory, featuredPool: heroPlusFeatured, products, kafartStories: rawKafart } = homepageData;
    const { topPool, editorialStories, opinionStories, portraitStories, digestStories } = sections;

    const usedSlugs = new Set<string>(
      [...(rawKafart || []).map((s: any) => s.slug), coverStory?.slug].filter(Boolean)
    );
    const carouselPool = (heroPlusFeatured || []).filter((s: any) => !usedSlugs.has(s.slug)).slice(0, 7);
    carouselPool.forEach((s: any) => usedSlugs.add(s.slug));
    const featuredPool = (topPool || []).filter((s: any) => !usedSlugs.has(s.slug));

    const dedup = (arr: any[]) => (arr || []).filter((s: any) => s?.slug && !usedSlugs.has(s.slug));

    const carouselStories = carouselPool.map((s: any) => ({
      slug: s.slug,
      title: s.title || "",
      categoryName: s.categories?.nodes?.[0]?.name || "Moveee Magazine",
      image: s.featuredImage?.node?.sourceUrl || null,
      alt: s.featuredImage?.node?.altText || s.title || "",
    }));

    const shopProducts = (products || []).slice(0, 10).map((p: any) => ({
      slug: p.slug,
      name: p.name,
      price: p.price || p.regularPrice || "",
      image: p.image?.sourceUrl || null,
      vendor: p.vendorProfile?.storeName || null,
      databaseId: p.databaseId ?? null,
    }));

    const featureStory =
      newsletters.find((n: any) => n.nlList === "culture-drop") || newsletters[0] || null;

    return {
      coverStory,
      carouselStories,
      featuredPool,
      shopProducts,
      portraitStories: dedup(portraitStories),
      editorialStories: dedup(editorialStories),
      digestStories: dedup(digestStories),
      opinionStories: dedup(opinionStories),
      featureStory,
      kafartStories: rawKafart || [],
      trendingCategories,
      recentlyReviewed,
    };
  } catch (err: any) {
    console.error("[HomepageView] loadHomeSections failed:", err?.message || err);
    return EMPTY;
  }
}

export default async function HomepageView({ edition }: { edition: EditionSlug }) {
  const {
    coverStory,
    editorialStories,
    trendingCategories,
    recentlyReviewed,
  } = await loadHomeSections(edition);

  // Build mosaic entries for the hero: 1 per type, sourced from recentlyReviewed
  // so each tile is guaranteed to have at least one review. averageRating falls
  // back to the most recent review's individual rating when no aggregate exists.
  const rv = recentlyReviewed;
  const rvRating = (e: { averageRating: number | null; recentReview?: { rating: number | null } | null }) =>
    e.averageRating ?? e.recentReview?.rating ?? null;

  const filmEntry  = rv.film[0]  ?? trendingCategories.find((c) => c.key === "film")?.entries[0]  ?? null;
  const musicEntry = rv.music[0] ?? trendingCategories.find((c) => c.key === "music")?.entries[0] ?? null;
  const bookEntry  = rv.book[0]  ?? trendingCategories.find((c) => c.key === "book")?.entries[0]  ?? null;
  const placeEntry = rv.place[0] ?? null;

  const mosaicItems: MosaicEntry[] = [
    filmEntry  && { title: decodeHtml(filmEntry.title),  typeKey: "film",  typeLabel: "Film",  creator: filmEntry.creator  ? decodeHtml(filmEntry.creator)  : null, rating: rvRating(filmEntry),  slug: filmEntry.slug,  thumbnail: filmEntry.thumbnail },
    musicEntry && { title: decodeHtml(musicEntry.title), typeKey: "music", typeLabel: "Music", creator: musicEntry.creator ? decodeHtml(musicEntry.creator) : null, rating: rvRating(musicEntry), slug: musicEntry.slug, thumbnail: musicEntry.thumbnail },
    bookEntry  && { title: decodeHtml(bookEntry.title),  typeKey: "book",  typeLabel: "Book",  creator: bookEntry.creator  ? decodeHtml(bookEntry.creator)  : null, rating: rvRating(bookEntry),  slug: bookEntry.slug,  thumbnail: bookEntry.thumbnail },
    placeEntry && { title: decodeHtml(placeEntry.title), typeKey: "place", typeLabel: "Place", creator: placeEntry.creator ? decodeHtml(placeEntry.creator) : null, rating: rvRating(placeEntry), slug: placeEntry.slug, thumbnail: placeEntry.thumbnail },
  ].filter((x): x is MosaicEntry => Boolean(x));

  return (
    <div className="hpv2">
      <HomepageHeader />
      <HomepageHeroCompact mosaicItems={mosaicItems} />

      <HomepageDiscoveryV3
        trendingCategories={trendingCategories}
        recentlyReviewed={recentlyReviewed}
        hideRecent
      />

      <HomepageMagazineBento
        coverStory={coverStory}
        editorialStories={editorialStories}
      />

      <HomepageRecentSection
        trendingCategories={trendingCategories}
        recentlyReviewed={recentlyReviewed}
      />
    </div>
  );
}
