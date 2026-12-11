import type { MetadataRoute } from "next";
import {
  getWPData,
  GET_STORIES,
  GET_PRODUCTS,
  getNewslettersWithFallback,
  GET_JOURNEYS,
  GET_FILTERS,
  GET_DIRECTORY_SLUGS_FOR_SITEMAP,
  isLiteraryPost,
  LITERARY_GENRES,
  isCommonsPost,
  COMMONS_SECTIONS,
} from "@/lib/wp";
import { FEATURE_PAGES } from "@/lib/features";

const BASE = "https://themoveee.com";

async function fetchSlugs<T extends { slug: string }>(
  query: string,
  vars: Record<string, unknown>,
  extract: (data: any) => T[]
): Promise<T[]> {
  try {
    const data = await getWPData(query, vars, { revalidate: 3600 });
    return extract(data) ?? [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, products, newsletters, journeys, filters, directorySlugs] = await Promise.all([
    fetchSlugs(GET_STORIES, { first: 500 }, (d) => d?.posts?.nodes ?? []),
    fetchSlugs(GET_PRODUCTS, { first: 500 }, (d) => d?.products?.nodes ?? []),
    getNewslettersWithFallback(200, { revalidate: 3600 }).catch(() => []),
    fetchSlugs(GET_JOURNEYS, { first: 100 }, (d) => d?.cultureJourneys?.nodes ?? []),
    getWPData(GET_FILTERS, {}, { revalidate: 3600 }).catch(() => null),
    fetchSlugs(GET_DIRECTORY_SLUGS_FOR_SITEMAP, { first: 2000 }, (d) => d?.cultureDirectories?.nodes ?? []),
  ]);
  const countries: { slug: string }[] = filters?.countries?.nodes ?? [];

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE,                   changeFrequency: "daily"   as const, priority: 1.0, lastModified: new Date() },
    { url: `${BASE}/magazine`,     changeFrequency: "daily"   as const, priority: 0.9, lastModified: new Date() },
    { url: `${BASE}/newsletter`,   changeFrequency: "weekly"  as const, priority: 0.8, lastModified: new Date() },
    { url: `${BASE}/newsletter/culture-drop`, changeFrequency: "weekly" as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/newsletter/getmelit`,     changeFrequency: "weekly" as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/lifestyle`,         changeFrequency: "daily"   as const, priority: 0.8, lastModified: new Date() },
    { url: `${BASE}/journeys`,     changeFrequency: "weekly"  as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/makers`,       changeFrequency: "weekly"  as const, priority: 0.6, lastModified: new Date() },
{ url: `${BASE}/features`,     changeFrequency: "monthly" as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/literary`,     changeFrequency: "weekly"  as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/literary/submit`, changeFrequency: "monthly" as const, priority: 0.4, lastModified: new Date() },
    { url: `${BASE}/commons`,      changeFrequency: "weekly"  as const, priority: 0.7, lastModified: new Date() },
    { url: `${BASE}/stoop`,        changeFrequency: "monthly" as const, priority: 0.8, lastModified: new Date() },
  ];

  const literaryGenreUrls: MetadataRoute.Sitemap = LITERARY_GENRES.map((g) => ({
    url: `${BASE}/literary/${g.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
    lastModified: new Date(),
  }));

  const commonsSectionUrls: MetadataRoute.Sitemap = COMMONS_SECTIONS.map((s) => ({
    url: `${BASE}/commons/${s.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.6,
    lastModified: new Date(),
  }));

  const featureUrls: MetadataRoute.Sitemap = FEATURE_PAGES.map((f) => ({
    url: `${BASE}/features/${f.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.6,
    lastModified: new Date(),
  }));

  // Literary pieces are still fetched by GET_STORIES (same `post` type,
  // see "The Moveee Literary" in CLAUDE.md), but /magazine/[slug] redirects
  // them to /literary/[slug] — listing them under /magazine/ here would
  // point crawlers at a URL that immediately 308s, and skipping them from
  // literaryUrls would leave them with no sitemap entry at all.
  const articleUrls: MetadataRoute.Sitemap = articles
    .filter((a) => !isLiteraryPost(a as any) && !isCommonsPost(a as any))
    .map((a) => ({
      url: `${BASE}/magazine/${a.slug}`,
      lastModified: new Date((a as any).modified || (a as any).date || new Date()),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    }));

  const literaryPieceUrls: MetadataRoute.Sitemap = articles
    .filter((a) => isLiteraryPost(a as any))
    .map((a) => ({
      url: `${BASE}/literary/${a.slug}`,
      lastModified: new Date((a as any).modified || (a as any).date || new Date()),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  // Same "same `post` type, redirects off /magazine/[slug]" reasoning as
  // literaryPieceUrls above — every piece that qualifies for the Commons
  // feed at all (category OR author, see isCommonsPost's doc comment in
  // wp.ts) has a canonical /commons/{slug} URL now, not just category
  // members.
  const commonsPieceUrls: MetadataRoute.Sitemap = articles
    .filter((a) => isCommonsPost(a as any))
    .map((a) => ({
      url: `${BASE}/commons/${a.slug}`,
      lastModified: new Date((a as any).modified || (a as any).date || new Date()),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  const productUrls: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${BASE}/lifestyle/${p.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const newsletterUrls: MetadataRoute.Sitemap = newsletters.map((n) => ({
    url: `${BASE}/newsletter/${n.slug}`,
    lastModified: new Date((n as any).modified || (n as any).date || new Date()),
    changeFrequency: "yearly" as const,
    priority: 0.6,
  }));

  const journeyUrls: MetadataRoute.Sitemap = journeys.map((j) => ({
    url: `${BASE}/journeys/${j.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const countryUrls: MetadataRoute.Sitemap = countries.map((c) => ({
    url: `${BASE}/magazine/country/${c.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const directoryUrls: MetadataRoute.Sitemap = directorySlugs.map((e: { slug: string; modified?: string }) => ({
    url: `${BASE}/directory/${e.slug}`,
    lastModified: e.modified ? new Date(e.modified) : new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...staticPages,
    ...literaryGenreUrls,
    ...commonsSectionUrls,
    ...featureUrls,
    ...articleUrls,
    ...literaryPieceUrls,
    ...commonsPieceUrls,
    ...productUrls,
    ...newsletterUrls,
    ...journeyUrls,
    ...countryUrls,
    ...directoryUrls,
  ];
}
