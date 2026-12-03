const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";

export interface LifestyleGathering {
  id: number;
  title: string;
  excerpt: string;
  /** Recurring schedule label set in the event title or tagline, e.g. "Wednesdays · 6 PM" */
  schedule: string | null;
  imageUrl: string | null;
}

export async function fetchLifestyleGatherings(): Promise<LifestyleGathering[]> {
  try {
    const res = await fetch(
      `${WP_URL}/wp-json/wp/v2/culture_event?culture_interest=lifestyle-gathering&per_page=10&orderby=menu_order&order=asc&_fields=id,title,excerpt,meta`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return [];
    const items: any[] = await res.json();
    return items.map((item) => ({
      id: item.id,
      title: item.title?.rendered ? stripTags(item.title.rendered) : "",
      excerpt: item.excerpt?.rendered ? stripTags(item.excerpt.rendered) : "",
      schedule: item.meta?.["_culture_tagline"] || null,
      imageUrl: item.meta?.["_culture_event_image_url"] || null,
    }));
  } catch {
    return [];
  }
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}
