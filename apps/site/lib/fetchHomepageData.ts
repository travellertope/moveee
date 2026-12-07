import {
  getWPData,
  GET_STORIES,
  GET_SERIES_STORIES_BATCH,
  GET_PRODUCTS,
  getLatestIssue,
  getPostsByIssue,
  getStoriesByCountrySlugs,
  isCommonsPost,
  type IssueTerm,
} from "@/lib/wp";
import { EDITIONS, type RegionalSlug } from "@/lib/editions";

/**
 * Fetch all data needed for a homepage edition (editorial only).
 * All independent CMS calls fire in parallel via Promise.all — previously they
 * were sequential, adding up to 10-15s of stacked latency on cold cache.
 */
export async function fetchHomepageData(edition?: RegionalSlug) {
  const OPT = { revalidate: 600 };
  const editionTag = edition ? EDITIONS[edition]?.tag : undefined;
  const countrySlugs = edition ? (EDITIONS[edition]?.countrySlugs ?? []) as unknown as string[] : [];

  // ── Fire all independent fetches in one round trip ───────────────────────
  const [
    featuredData,
    editionPostsRaw,
    latestData,
    globalProductsData,
    taggedProductsData,
    latestIssue,
    interviewData,
    kafartData,
    seriesData,
  ] = await Promise.all([
    // 0. Featured hero pool (tag: "featured")
    getWPData(GET_STORIES, { first: 9, tag: "featured" }, OPT).catch(() => null),
    // 1a. Edition-scoped stories (empty array when no edition)
    edition
      ? getStoriesByCountrySlugs(countrySlugs, 14, OPT).catch(() => [])
      : Promise.resolve([]),
    // 1b. Latest/global stories (first: 20 for edition blending, 14 for global)
    getWPData(GET_STORIES, { first: edition ? 20 : 14 }, OPT).catch(() => null),
    // 2a. Global products
    getWPData(GET_PRODUCTS, { first: 10 }, OPT).catch(() => null),
    // 2b. Edition-tagged products (null when no edition tag)
    editionTag
      ? getWPData(GET_PRODUCTS, { first: 10, tag: editionTag }, OPT).catch(() => null)
      : Promise.resolve(null),
    // 3. Latest issue (issue stories fetched below, needs this ID)
    getLatestIssue().catch(() => null),
    // 4. Interviews
    getWPData(GET_STORIES, { first: 10, categoryName: "Interviews" }, OPT).catch(() => null),
    // 5. KAFART2026 partner stories
    getWPData(GET_STORIES, { first: 30, tag: "kafart2026" }, OPT).catch(() => null),
    // 6. Series (single batched query)
    getWPData(GET_SERIES_STORIES_BATCH, {}, OPT).catch(() => null),
  ]);

  // ── Latest issue stories: depends on latestIssue.id from above ───────────
  let latestIssueStories: any[] = [];
  if (latestIssue) {
    latestIssueStories = await getPostsByIssue((latestIssue as IssueTerm).id).catch(() => []);
  }

  // ── Process: featured pool ────────────────────────────────────────────────
  let featuredPool: any[] = (featuredData?.posts?.nodes || []).filter(
    (p: any) =>
      !isCommonsPost(p) &&
      !(p.tags?.nodes ?? []).some((t: any) => t.slug === "kafart2026")
  );

  // ── Process: stories + cover ──────────────────────────────────────────────
  let stories: any[] = [];
  let coverStory: any = null;

  if (edition) {
    const editionPosts = (editionPostsRaw as any[]).filter((p: any) => !isCommonsPost(p));
    const latestPosts: any[] = (latestData?.posts?.nodes || []).filter((p: any) => !isCommonsPost(p));

    const allEditionCountrySlugs = new Set(
      Object.values(EDITIONS).flatMap((e) => e.countrySlugs as unknown as string[])
    );
    const editionIds = new Set(editionPosts.map((p: any) => p.id));
    const universalPosts = latestPosts.filter((p: any) => {
      if (editionIds.has(p.id)) return false;
      const postCountrySlugs: string[] = (p.countries?.nodes ?? []).map((c: any) => c.slug);
      return !postCountrySlugs.some((s) => allEditionCountrySlugs.has(s));
    });

    const pool = [...editionPosts, ...universalPosts];
    coverStory = featuredPool[0] || pool[0] || null;
    stories = pool.filter((s: any) => s.slug !== coverStory?.slug).slice(0, 13);
  } else {
    const pool: any[] = (latestData?.posts?.nodes || []).filter((p: any) => !isCommonsPost(p));
    coverStory = featuredPool[0] || pool[0] || null;
    stories = pool.filter((s: any) => s.slug !== coverStory?.slug).slice(0, 13);
  }

  // ── Process: products ─────────────────────────────────────────────────────
  const globalProducts: any[] = globalProductsData?.products?.nodes || [];
  let products: any[];
  if (editionTag && taggedProductsData) {
    const taggedProducts: any[] = taggedProductsData?.products?.nodes || [];
    const existingIds = new Set(taggedProducts.map((p: any) => p.id));
    products = [
      ...taggedProducts,
      ...globalProducts.filter((p: any) => !existingIds.has(p.id)),
    ].slice(0, 10);
  } else {
    products = globalProducts.slice(0, 10);
  }

  // ── Process: interviews, kafart, series ───────────────────────────────────
  let interviewStories: any[] = (interviewData?.posts?.nodes || []).filter(
    (p: any) => !isCommonsPost(p)
  );
  let kafartStories: any[] = (kafartData?.posts?.nodes || []).filter(
    (p: any) => !isCommonsPost(p)
  );
  let seriesTheRadar      = seriesData?.theRadar?.posts?.nodes      || [];
  let seriesPortraits     = seriesData?.portraits?.posts?.nodes     || [];
  let seriesTheLane       = seriesData?.theLane?.posts?.nodes       || [];
  let seriesThinkCreative = seriesData?.thinkCreative?.posts?.nodes || [];

  // ── Deduplicate by slug ───────────────────────────────────────────────────
  const usedSlugs = new Set<string>(
    kafartStories.map((s: any) => s.slug).filter(Boolean)
  );

  featuredPool = featuredPool.filter((s: any) => s.slug && !usedSlugs.has(s.slug));
  if (coverStory?.slug && usedSlugs.has(coverStory.slug)) {
    coverStory = featuredPool[0] || stories.find((s: any) => !usedSlugs.has(s.slug)) || null;
  }

  latestIssueStories = latestIssueStories.filter((s: any) => {
    if (!s.slug || usedSlugs.has(s.slug)) return false;
    usedSlugs.add(s.slug);
    return true;
  });

  if (coverStory?.slug) usedSlugs.add(coverStory.slug);

  stories = stories.filter((s: any) => {
    if (!s.slug || usedSlugs.has(s.slug)) return false;
    usedSlugs.add(s.slug);
    return true;
  });

  interviewStories = interviewStories.filter((s: any) => {
    if (!s.slug || usedSlugs.has(s.slug)) return false;
    usedSlugs.add(s.slug);
    return true;
  });

  const filterSeries = (posts: any[]) =>
    posts.filter((s: any) => s.slug && !usedSlugs.has(s.slug)).slice(0, 4);
  seriesTheRadar      = filterSeries(seriesTheRadar);
  seriesPortraits     = filterSeries(seriesPortraits);
  seriesTheLane       = filterSeries(seriesTheLane);
  seriesThinkCreative = filterSeries(seriesThinkCreative);

  return {
    coverStory, featuredPool, stories, products,
    latestIssue, latestIssueStories, interviewStories,
    seriesTheRadar, seriesPortraits, seriesTheLane, seriesThinkCreative,
    kafartStories,
  };
}
