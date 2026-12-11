import { getDirectoryEntryWithFallback, getDirectoryEntriesWithFallback, getDirectoryPosts, getDirectoryEvents, getPersonWorks, type DirectoryEvent, type PersonWork } from "@/lib/wp";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getAccessLevel, canViewContent } from "@/lib/access";
import "../../../directory.css";
import DirectoryEntryContent from "./DirectoryEntryContent";

export const dynamic = 'force-dynamic';
export const dynamicParams = true;

const TYPE_LABELS: Record<string, string> = {
  person:   "Person",
  place:    "Place",
  movement: "Movement",
  genre:    "Genre",
  concept:  "Concept",
  artwork:  "Artwork",
  food:     "Food & Drink",
  fashion:  "Fashion",
  film:     "Film",
  book:     "Book",
  album:    "Music",
  "tv-series": "TV Series",
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const entry = await getDirectoryEntryWithFallback(slug);
  if (!entry) return { title: { absolute: "Culture Directory | Moveee" } };
  const imageUrl = entry.featuredImage?.node?.sourceUrl || "/og-fallback.png";
  const desc = entry.excerpt?.replace(/<[^>]*>/g, "").slice(0, 160);
  const cleanTitle = entry.title?.replace(/<[^>]*>/g, "") ?? entry.title;
  return {
    title: { absolute: `${cleanTitle} | Culture Directory | Moveee` },
    description: desc,
    alternates: { canonical: `https://themoveee.com/directory/${slug}` },
    openGraph: { title: cleanTitle, description: desc, images: [{ url: imageUrl, width: 1200, height: 630 }], url: `https://themoveee.com/directory/${slug}` },
    twitter: { card: "summary_large_image", title: cleanTitle, description: desc, images: [imageUrl] },
  };
}

export default async function DirectoryEntryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const entry = await getDirectoryEntryWithFallback(slug);
  if (!entry) notFound();

  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  const accessLevel = getAccessLevel(entry);
  const canView = canViewContent(accessLevel, user);
  const isLoggedIn = !!user;

  const typeNode = entry.cultureDirectoryTypes?.nodes?.[0];
  const typeSlug = typeNode?.slug ?? "";
  const typeLabel = TYPE_LABELS[typeSlug] ?? typeNode?.name ?? "Entry";
  const img = entry.featuredImage?.node?.sourceUrl || entry.externalCoverUrl || entry.communityPhotoCover || null;

  const LINE_SOURCE_TYPES: Record<string, string> = { book: "book", film: "film", album: "album", "tv-series": "film" };
  const quoteLinkRole = typeSlug === "person" ? "author" : "source";
  const quoteLinkType = typeSlug === "person" ? "" : LINE_SOURCE_TYPES[typeSlug] ?? "";
  const interests: any[] = entry.cultureInterests?.nodes ?? [];
  const works: { title: string; imageUrl: string }[] = entry.selectedWorks ?? [];

  const date = entry.date
    ? new Date(entry.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;

  let relatedEntries: any[] = [];
  const interestSlugs = new Set(interests.map((i: any) => i.slug));

  try {
    const allEntries = await getDirectoryEntriesWithFallback(200);
    const scored: { entry: any; score: number }[] = allEntries
      .filter((e: any) => e.slug !== slug)
      .filter((e: any) => {
        return !!(e.featuredImage?.node?.sourceUrl || e.externalCoverUrl);
      })
      .map((e: any) => {
        const eType = e.cultureDirectoryTypes?.nodes?.[0]?.slug ?? "";
        const eInterests: string[] = (e.cultureInterests?.nodes ?? []).map((n: any) => n.slug);
        let score = 0;
        if (typeSlug && eType === typeSlug) score += 2;
        eInterests.forEach((s: string) => { if (interestSlugs.has(s)) score += 1; });
        return { entry: e, score };
      })
      .filter(({ score }: { score: number }) => score > 0)
      .sort((a: { score: number }, b: { score: number }) => b.score - a.score);
    relatedEntries = scored.slice(0, 5).map(({ entry }) => entry);
  } catch (err) {
    console.error("[directory] related fetch failed:", err);
  }

  const websiteUrl      = entry.websiteUrl      ?? "";
  const instagramHandle = entry.instagramHandle ?? "";
  const twitterHandle   = entry.twitterHandle   ?? "";
  const infobox: Record<string, string> = entry.infobox ?? {};

  // Parse cast list server-side so we can resolve names to directory slugs.
  const rawStarring = infobox["starring"] ?? "";
  const castNames: string[] = (() => {
    if (!rawStarring) return [];
    try {
      const p = JSON.parse(rawStarring);
      if (Array.isArray(p)) return p.map(String).filter(Boolean);
    } catch {}
    return rawStarring.split(/[,;\n]/).map((s: string) => s.trim()).filter(Boolean);
  })();

  const personName = typeSlug === "person"
    ? (entry.title ?? "").replace(/<[^>]*>/g, "").trim()
    : "";

  const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

  const [communityData, directoryEvents, personWorks, castSlugsRaw] = await Promise.all([
    entry.databaseId
      ? getDirectoryPosts(entry.databaseId)
      : Promise.resolve({ posts: [], quotes: [], summary: { total_posts: 0, average_rating: null, by_template: {}, total_quotes: 0 } }),
    entry.databaseId
      ? getDirectoryEvents(entry.databaseId)
      : Promise.resolve([] as DirectoryEvent[]),
    personName ? getPersonWorks(personName) : Promise.resolve([] as PersonWork[]),
    castNames.length > 0
      ? fetch(
          `${WP_URL}/wp-json/culture/v1/directory/resolve-names?type=person&${castNames.map(n => `names[]=${encodeURIComponent(n)}`).join("&")}`,
          { next: { revalidate: 3600 } }
        ).then(r => r.ok ? r.json() : { matched: {} }).catch(() => ({ matched: {} }))
      : Promise.resolve({ matched: {} }),
  ]);
  const { posts: communityPosts, summary: communitySummary } = communityData;
  const directoryQuotes = communityData.quotes ?? [];
  const castSlugs: Record<string, string> = castSlugsRaw?.matched ?? {};

  type InfoboxField = { label: string; key: string };
  const INFOBOX_DEFS: Record<string, InfoboxField[]> = {
    person: [
      { label: "Born",                  key: "born" },
      { label: "Died",                  key: "died" },
      { label: "Nationality",           key: "nationality" },
      { label: "Occupation",            key: "occupation" },
      { label: "Known For",             key: "knownFor" },
      { label: "Origin",                key: "originCity" },
      { label: "Active Years",          key: "activeYears" },
      { label: "Labels / Affiliations", key: "labels" },
      { label: "Education",             key: "education" },
      { label: "Notable Awards",        key: "awards" },
    ],
    place: [
      { label: "Address",           key: "address" },
      { label: "Country",           key: "country" },
      { label: "Region / State",    key: "region" },
      { label: "Population",        key: "population" },
      { label: "Official Language", key: "officialLanguage" },
      { label: "Currency",          key: "currency" },
      { label: "Founded",           key: "founded" },
      { label: "Area",              key: "area" },
    ],
    movement: [
      { label: "Founded",           key: "founded" },
      { label: "Founders",          key: "founders" },
      { label: "Origin Country",    key: "originCountry" },
      { label: "Active Period",     key: "activePeriod" },
      { label: "Ideology",          key: "ideology" },
      { label: "Key Figures",       key: "keyFigures" },
      { label: "Related Movements", key: "relatedMovements" },
    ],
    genre: [
      { label: "Origin Country",  key: "originCountry" },
      { label: "Origin Decade",   key: "originDecade" },
      { label: "Key Instruments", key: "instruments" },
      { label: "Tempo (BPM)",     key: "tempoBpm" },
      { label: "Key Artists",     key: "keyArtists" },
      { label: "Related Genres",  key: "relatedGenres" },
      { label: "Subgenres",       key: "subgenres" },
    ],
    concept: [
      { label: "Origin Country",   key: "originCountry" },
      { label: "Period / Era",     key: "period" },
      { label: "Known For",        key: "knownFor" },
      { label: "Key Thinkers",     key: "keyThinkers" },
      { label: "Related Concepts", key: "relatedConcepts" },
    ],
    film: [
      { label: "Director",           key: "director" },
      { label: "Year",               key: "year" },
      { label: "Runtime",            key: "runtime" },
      { label: "Country",            key: "country" },
      { label: "Language",           key: "language" },
      { label: "Distributor",        key: "distributor" },
      { label: "Production Company", key: "productionCompany" },
      { label: "Cinematographer",    key: "cinematographer" },
      { label: "Starring",           key: "starring" },
    ],
    book: [
      { label: "Author",         key: "author" },
      { label: "Year Published", key: "yearPublished" },
      { label: "Genre",          key: "genre" },
      { label: "Publisher",      key: "publisher" },
      { label: "Language",       key: "language" },
      { label: "Pages",          key: "pages" },
      { label: "ISBN",           key: "isbn" },
    ],
    album: [
      { label: "Artist", key: "artist" },
      { label: "Year",   key: "year" },
      { label: "Genre",  key: "genre" },
    ],
    artwork: [
      { label: "Artist",           key: "artist" },
      { label: "Year",             key: "year" },
      { label: "Medium",           key: "medium" },
      { label: "Dimensions",       key: "dimensions" },
      { label: "Style / Movement", key: "style" },
      { label: "Current Location", key: "currentLocation" },
      { label: "Collection",       key: "artCollection" },
    ],
    food: [
      { label: "Origin Country",   key: "originCountry" },
      { label: "Food Type",        key: "foodType" },
      { label: "Also Known As",    key: "alsoKnownAs" },
      { label: "Cultural Context", key: "culturalContext" },
      { label: "Main Ingredients", key: "mainIngredients" },
    ],
    fashion: [
      { label: "Origin / Region",       key: "origin" },
      { label: "Era / Period",          key: "era" },
      { label: "Style / Category",      key: "style" },
      { label: "Materials / Fabric",    key: "materials" },
      { label: "Key Designers",         key: "keyDesigners" },
      { label: "Cultural Significance", key: "culturalSignificance" },
    ],
    "tv-series": [
      { label: "Created By",         key: "creator" },
      { label: "Network / Platform", key: "network" },
      { label: "Seasons",            key: "seasons" },
      { label: "Years",              key: "years" },
      { label: "Country",            key: "country" },
      { label: "Language",           key: "language" },
      { label: "Genre",              key: "genre" },
      { label: "Starring",           key: "starring" },
    ],
  };
  const infoboxFields = INFOBOX_DEFS[typeSlug] ?? [];

  const coverAspect = typeSlug === "album" ? "square" : "portrait";

  const creatorLine = (() => {
    if (typeSlug === "book") return entry.aboutValue || infobox["author"] || null;
    if (typeSlug === "album") return entry.aboutValue || infobox["artist"] || null;
    if (typeSlug === "film") {
      const parts: string[] = [];
      if (infobox["director"]) parts.push(`Directed by ${infobox["director"]}`);
      if (infobox["year"]) parts.push(infobox["year"]);
      return parts.join(", ") || null;
    }
    if (typeSlug === "tv-series") {
      const parts: string[] = [];
      if (infobox["creator"]) parts.push(`Created by ${infobox["creator"]}`);
      if (infobox["years"] || infobox["year"]) parts.push(infobox["years"] || infobox["year"]);
      return parts.join(", ") || null;
    }
    if (typeSlug === "person") {
      return [infobox["nationality"], infobox["occupation"]].filter(Boolean).join(" · ") || null;
    }
    return null;
  })();

  const quoteAuthorName = (() => {
    if (typeSlug === "book") return entry.aboutValue || infobox["author"] || null;
    if (typeSlug === "album") return entry.aboutValue || infobox["artist"] || null;
    if (typeSlug === "film") return infobox["director"] || null;
    if (typeSlug === "tv-series") return infobox["creator"] || null;
    return null;
  })();

  const tagPills: string[] = [];
  if (typeSlug === "book") {
    if (infobox["genre"]) tagPills.push(infobox["genre"]);
    if (infobox["yearPublished"]) tagPills.push(infobox["yearPublished"]);
    if (infobox["pages"]) tagPills.push(`${infobox["pages"]} pages`);
  } else if (typeSlug === "film") {
    if (infobox["genre"] || interests[0]?.name) tagPills.push(infobox["genre"] || interests[0]?.name);
    if (infobox["year"]) tagPills.push(infobox["year"]);
    if (infobox["runtime"]) tagPills.push(infobox["runtime"]);
  } else if (typeSlug === "album") {
    if (infobox["genre"] || interests[0]?.name) tagPills.push(infobox["genre"] || interests[0]?.name);
    if (infobox["year"]) tagPills.push(infobox["year"]);
    if (infobox["tracks"]) tagPills.push(`${infobox["tracks"]} tracks`);
  } else if (typeSlug === "tv-series") {
    if (infobox["genre"]) tagPills.push(infobox["genre"]);
    if (infobox["seasons"]) tagPills.push(`${infobox["seasons"]} seasons`);
    if (infobox["years"] || infobox["year"]) tagPills.push(infobox["years"] || infobox["year"]);
  } else {
    interests.slice(0, 4).forEach((t: any) => tagPills.push(t.name));
  }

  const canonicalUrl = `https://themoveee.com/directory/${slug}`;
  const pageTitle = entry.title?.replace(/<[^>]*>/g, "") ?? "";
  const pageDesc = entry.excerpt?.replace(/<[^>]*>/g, "").slice(0, 300) ?? "";
  const pageImage = img ?? undefined;
  const ratingValue = entry.averageRating ?? communitySummary?.average_rating;
  const ratingCount = entry.communityReviewCount ?? communitySummary?.total_posts ?? 0;

  const aggregateRating =
    ratingValue && ratingCount > 0
      ? { "@type": "AggregateRating", ratingValue: Number(ratingValue).toFixed(1), bestRating: "5", worstRating: "1", ratingCount }
      : undefined;

  let jsonLd: Record<string, unknown> | null = null;

  if (typeSlug === "book") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": "Book",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["author"] ? { author: { "@type": "Person", name: infobox["author"] } } : {}),
      ...(infobox["yearPublished"] ? { datePublished: infobox["yearPublished"] } : {}),
      ...(infobox["publisher"] ? { publisher: { "@type": "Organization", name: infobox["publisher"] } } : {}),
      ...(infobox["isbn"] ? { isbn: infobox["isbn"] } : {}),
      ...(infobox["language"] ? { inLanguage: infobox["language"] } : {}),
      ...(aggregateRating ? { aggregateRating } : {}),
      url: canonicalUrl,
    };
  } else if (typeSlug === "film") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": "Movie",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["director"] ? { director: { "@type": "Person", name: infobox["director"] } } : {}),
      ...(infobox["year"] ? { dateCreated: infobox["year"] } : {}),
      ...(infobox["language"] ? { inLanguage: infobox["language"] } : {}),
      ...(castNames.length > 0 ? { actor: castNames.map(n => ({ "@type": "Person", name: n })) } : {}),
      ...(aggregateRating ? { aggregateRating } : {}),
      url: canonicalUrl,
    };
  } else if (typeSlug === "album") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": "MusicAlbum",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["artist"] ? { byArtist: { "@type": "MusicGroup", name: infobox["artist"] } } : {}),
      ...(infobox["year"] ? { datePublished: infobox["year"] } : {}),
      ...(aggregateRating ? { aggregateRating } : {}),
      url: canonicalUrl,
    };
  } else if (typeSlug === "tv-series") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": "TVSeries",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["creator"] ? { creator: { "@type": "Person", name: infobox["creator"] } } : {}),
      ...(infobox["years"] || infobox["year"] ? { dateCreated: infobox["years"] || infobox["year"] } : {}),
      ...(infobox["language"] ? { inLanguage: infobox["language"] } : {}),
      ...(aggregateRating ? { aggregateRating } : {}),
      url: canonicalUrl,
    };
  } else if (typeSlug === "person") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": "Person",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["nationality"] ? { nationality: { "@type": "Country", name: infobox["nationality"] } } : {}),
      ...(infobox["born"] ? { birthDate: infobox["born"] } : {}),
      ...(infobox["died"] ? { deathDate: infobox["died"] } : {}),
      ...(infobox["occupation"] ? { jobTitle: infobox["occupation"] } : {}),
      ...(websiteUrl ? { sameAs: [websiteUrl] } : {}),
      url: canonicalUrl,
    };
  } else if (typeSlug === "place") {
    jsonLd = {
      "@context": "https://schema.org",
      "@type": infobox["address"] ? "LocalBusiness" : "Place",
      name: pageTitle,
      description: pageDesc,
      ...(pageImage ? { image: pageImage } : {}),
      ...(infobox["address"] ? { address: infobox["address"] } : {}),
      ...(websiteUrl ? { url: websiteUrl } : { url: canonicalUrl }),
      ...(aggregateRating ? { aggregateRating } : {}),
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <DirectoryEntryContent
        entry={entry}
        typeSlug={typeSlug}
        typeLabel={typeLabel}
        img={img}
        coverAspect={coverAspect}
        creatorLine={creatorLine}
        quoteAuthorName={quoteAuthorName}
        tagPills={tagPills}
        infoboxFields={infoboxFields}
        infobox={infobox}
        interests={interests}
        works={works}
        personWorks={personWorks}
        communityPosts={communityPosts}
        communitySummary={communitySummary}
        directoryQuotes={directoryQuotes}
        directoryEvents={directoryEvents}
        relatedEntries={relatedEntries}
        slug={slug}
        quoteLinkRole={quoteLinkRole}
        quoteLinkType={quoteLinkType}
        isLoggedIn={isLoggedIn}
        canView={canView}
        accessLevel={accessLevel}
        websiteUrl={websiteUrl}
        instagramHandle={instagramHandle}
        twitterHandle={twitterHandle}
        date={date}
        castSlugs={castSlugs}
      />
    </>
  );
}
