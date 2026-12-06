"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import type { FeedItem, FeedItemType } from "@/lib/unified-feed";
import { interestsToTagSet } from "@/lib/interest-mappings";
import { rankFeed, matchesInterests } from "@/lib/feed-recommendations";
import { isEventItem } from "@/lib/event-spotlight";
import FeedCard from "./FeedCard";
import StoopReminderCard from "./StoopReminderCard";
import { type ComposerTab } from "./ComposerModal";
import { openComposer, onComposerSuccess } from "@/lib/composerBus";
import StoopsNearYouWidget from "./StoopsNearYouWidget";
import { Star, PenLine, Palette, BarChart2, MessageSquare, Map, CalendarDays, Flame, User, Building2, UtensilsCrossed, BookOpen, Film, Music2, Waves, Lightbulb, Shirt, Tv, Sparkles, type LucideIcon } from "lucide-react";
import "@/app/pulse-layout.css";
import "@/app/stoop.css";


const SECTION_HUB_SLUGS: Record<string, string> = {
  Music: "music", Fashion: "fashion", Art: "art", Film: "film", Food: "food",
  Sport: "sport", Travel: "travel", Ideas: "ideas", Literature: "literature",
  Design: "design", Tech: "tech",
};

const COMPOSER_PILLS: { tab: ComposerTab; label: string; sub: string; Icon: LucideIcon; bg: string; border: string }[] = [
  { tab: "review",    label: "Log",       sub: "Rate & review",  Icon: Star,          bg: "rgba(179,130,56,.12)",  border: "rgba(179,130,56,.3)"  },
  { tab: "update",    label: "Update",    sub: "Quick thought",  Icon: PenLine,        bg: "rgba(122,36,28,.12)",   border: "rgba(122,36,28,.3)"   },
  { tab: "art",       label: "Project",   sub: "Showcase work",  Icon: Palette,        bg: "rgba(107,72,168,.12)",  border: "rgba(107,72,168,.3)"  },
  { tab: "poll",      label: "Poll",      sub: "Ask the feed",   Icon: BarChart2,      bg: "rgba(45,106,79,.12)",   border: "rgba(45,106,79,.3)"   },
  { tab: "quote",     label: "Quote",     sub: "Memorable line", Icon: MessageSquare,  bg: "rgba(13,115,119,.12)",  border: "rgba(13,115,119,.3)"  },
  { tab: "itinerary", label: "Itinerary", sub: "Curated route",  Icon: Map,            bg: "rgba(45,106,79,.12)",   border: "rgba(45,106,79,.3)"   },
  { tab: "event",     label: "Event",     sub: "Drop a date",    Icon: CalendarDays,   bg: "rgba(192,57,43,.12)",   border: "rgba(192,57,43,.3)"   },
];

const DIR_TYPE_ICON: Record<string, LucideIcon> = {
  person: User, place: Building2, food: UtensilsCrossed, book: BookOpen, film: Film,
  genre: Music2, movement: Waves, artwork: Palette, concept: Lightbulb,
  fashion: Shirt, "tv-series": Tv,
};

const TEMPLATE_TABS = [
  { key: "reviews",  label: "Reviews & Gems",  Icon: Star,         templates: ["hidden-gem", "food-review", "book-review", "music-review", "film-review"] },
  { key: "travel",   label: "Travel Routes",    Icon: Map,          templates: ["itinerary"] },
  { key: "showcase", label: "Projects",          Icon: Palette,      templates: ["project"] },
  { key: "polls",    label: "Polls",            Icon: BarChart2,    templates: ["poll"] },
  { key: "updates",  label: "Updates",          Icon: PenLine,      templates: ["post"] },
  { key: "quotes",   label: "Quotes",           Icon: MessageSquare, templates: ["quote"] },
  { key: "events",   label: "Events",           Icon: CalendarDays, templates: ["event"] },
] as const;

interface TrendingDirectoryEntry {
  id: number;
  title: string;
  slug: string;
  type: string;
  reviewCount: number;
}

interface PulseFeedProps {
  initialItems: FeedItem[];
}

export default function PulseFeed({ initialItems }: PulseFeedProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const [items, setItems] = useState<FeedItem[]>(initialItems);
  const [newPostBanner, setNewPostBanner] = useState(false);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const [activeType, setActiveType] = useState<FeedItemType | "all">("all");
  const [forYou, setForYou]           = useState(false);
  const [followingFilter, setFollowingFilter] = useState(false);
  const [activeRegion, setActiveRegion] = useState<string>("All");
  const [activeTag, setActiveTag] = useState<string>("");
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [activeTemplate, setActiveTemplate] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState(20);
  const [sortBy, setSortBy] = useState<"recent" | "top">("recent");
  const [feedTypeSheetOpen, setFeedTypeSheetOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const edition = document.cookie.split("; ").find(r => r.startsWith("moveee_edition="))?.split("=")[1];
    const editionToRegion: Record<string, string> = { uk: "UK", us: "US", africa: "Africa" };
    if (edition && editionToRegion[edition]) setActiveRegion(editionToRegion[edition]);
  }, []);

  useEffect(() => {
    const tag = searchParams.get("tag");
    if (tag) { setActiveType("community"); setActiveTag(tag); }
  }, [searchParams]);

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    items.forEach(item => {
      if (item.type === "community" && item.communityTag) tags.add(item.communityTag);
    });
    return Array.from(tags).sort();
  }, [items]);

  const userInterests = (session?.user as any)?.interests as string[] | undefined;
  const interestTagSet = useMemo(() => interestsToTagSet(userInterests ?? []), [userInterests]);
  const userCity   = (session?.user as any)?.city as string | undefined;
  const userCountry = (session?.user as any)?.countryOfResidence as string | undefined;
  const userRegion = useMemo(() => {
    if (!userCountry) return undefined;
    const map: Record<string, string> = {
      nigeria: "Africa", gh: "Africa", ghana: "Africa", kenya: "Africa", "south africa": "Africa",
      "united kingdom": "UK", uk: "UK", gb: "UK",
      "united states": "US", us: "US", canada: "US",
      france: "Europe", germany: "Europe",
    };
    return map[userCountry.toLowerCase().trim()] ?? undefined;
  }, [userCountry]);
  const hasInterests = (userInterests?.length ?? 0) > 0;

  const [followedUsernames, setFollowedUsernames] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!session?.user) return;
    fetch("/api/connect/follow/following")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data?.usernames) {
          setFollowedUsernames(new Set(data.usernames.map((u: string) => u.toLowerCase())));
        }
      })
      .catch(() => {});
  }, [session?.user]);

  const [followedOrJoinedHubIds, setFollowedOrJoinedHubIds] = useState<Set<number>>(new Set());
  const [hubCandidateItems, setHubCandidateItems] = useState<FeedItem[]>([]);
  useEffect(() => {
    if (!session?.user || !forYou) return;
    (async () => {
      try {
        const res = await fetch("/api/hub/my-hubs");
        if (!res.ok) return;
        const data = await res.json();
        const ids = new Set<number>([
          ...(data?.joined ?? []).map((h: any) => h.id),
          ...(data?.followed ?? []).map((h: any) => h.id),
        ]);
        setFollowedOrJoinedHubIds(ids);
        if (ids.size === 0) { setHubCandidateItems([]); return; }
        const candRes = await fetch(`/api/hub/for-you-candidates?hub_ids=${[...ids].join(",")}`);
        const candData = candRes.ok ? await candRes.json() : null;
        setHubCandidateItems(candData?.items ?? []);
      } catch {
        setFollowedOrJoinedHubIds(new Set());
        setHubCandidateItems([]);
      }
    })();
  }, [session?.user, forYou]);

  const activeTemplateTemplates = useMemo(() => (
    activeTemplate ? TEMPLATE_TABS.find(t => t.key === activeTemplate)?.templates ?? [] : []
  ), [activeTemplate]);

  const filtered = useMemo(() => items.filter(item => {
    const typeMatch = activeType === "all" || item.type === activeType;
    const regionMatch = activeRegion === "All" || !item.region || item.region.toLowerCase() === activeRegion.toLowerCase();
    const tagMatch = !activeTag || (item.type === "community" && (
      activeTag.startsWith("#")
        ? item.title.toLowerCase().includes(activeTag.toLowerCase())
        : item.communityTag === activeTag
    ));
    const catLower = activeCategory.toLowerCase();
    const categoryMatch = !activeCategory || (
      (item.type === "pulse"      && (item.category ?? "").toLowerCase()  === catLower) ||
      (item.type === "editorial"  && (item.category ?? "").toLowerCase()  === catLower) ||
      (item.type === "directory"  && (item.entryType ?? "").toLowerCase() === catLower)
    );
    const templateMatch = !activeTemplate || (
      // "quotes" tab maps to the standalone quote item type, not a community template
      (activeTemplate === "quotes" && item.type === "quote") ||
      // "events" tab maps to happening items + community posts with templateType:"event"
      (activeTemplate === "events" && isEventItem(item)) ||
      (item.type === "community" && activeTemplateTemplates.includes((item.templateType ?? "post") as never))
    );
    // Editorial happenings (type:"happening") go to Spotlight only; community event
    // posts (templateType:"event") appear in the main feed like other community posts.
    return typeMatch && regionMatch && tagMatch && categoryMatch && templateMatch && (activeTemplate === "events" || item.type !== "happening");
  }), [items, activeType, activeRegion, activeTag, activeCategory, activeTemplate, activeTemplateTemplates, interestTagSet]);

  // Posts from people you follow — community posts only
  const followingItems = useMemo(() => (
    filtered
      .filter(item => item.communityAuthorUsername && followedUsernames.has(item.communityAuthorUsername.toLowerCase()))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  ), [filtered, followedUsernames]);

  // Sort order: Following tab → followingItems; For You → ranked by interests;
  // otherwise → newest-first or top-by-engagement based on sortBy control.
  const sorted = useMemo(() => {
    if (followingFilter) return followingItems;
    if (forYou && hasInterests) {
      return rankFeed(
        [...filtered, ...hubCandidateItems.filter(item => !isEventItem(item))],
        interestTagSet, userCity, userRegion, followedUsernames, followedOrJoinedHubIds
      );
    }
    const pool = [...filtered];
    if (sortBy === "top") {
      return pool.sort((a, b) => {
        const engA = (a.reactions ? a.reactions.love + a.reactions.fire + a.reactions.clap : 0) + (a.commentCount ?? 0);
        const engB = (b.reactions ? b.reactions.love + b.reactions.fire + b.reactions.clap : 0) + (b.commentCount ?? 0);
        return engB - engA || new Date(b.date).getTime() - new Date(a.date).getTime();
      });
    }
    return pool.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [filtered, hubCandidateItems, forYou, hasInterests, interestTagSet, userCity, userRegion, followedUsernames, followedOrJoinedHubIds, followingFilter, followingItems, sortBy]);

  const [trendingDirectory, setTrendingDirectory] = useState<TrendingDirectoryEntry[]>([]);
  const [trendingDirectoryLabel, setTrendingDirectoryLabel] = useState("Trending Now");
  useEffect(() => {
    fetch("/api/directory/browse?sort=trending&per_page=3")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        const entries = data?.entries ?? [];
        if (entries.length > 0) {
          setTrendingDirectory(entries);
          return;
        }
        return fetch("/api/directory/browse?sort=recent&per_page=3")
          .then(res => res.ok ? res.json() : null)
          .then(recentData => {
            setTrendingDirectory(recentData?.entries ?? []);
            setTrendingDirectoryLabel("New in the Directory");
          });
      })
      .catch(() => {});
  }, []);

  // Auto-open the composer on ?compose=1[&tab=update|review|art|poll|quote|
  // itinerary|event] — the deep-link contract the retired /post/new page
  // now redirects into, so a bookmarked "new post" link still pulls up the
  // composer modal instead of 404ing. Strips both params afterward so a
  // refresh doesn't keep reopening it.
  useEffect(() => {
    if (searchParams.get("compose") !== "1") return;
    const tab = searchParams.get("tab") as ComposerTab | null;
    const VALID_TABS: ComposerTab[] = ["update", "review", "art", "poll", "quote", "itinerary", "event"];
    openComposer(tab && VALID_TABS.includes(tab) ? tab : "update");
    const next = new URLSearchParams(searchParams.toString());
    next.delete("compose");
    next.delete("tab");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Refresh the feed + show banner after any successful post from the global modal
  useEffect(() => onComposerSuccess(() => {
    setNewPostBanner(true);
    router.refresh();
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setNewPostBanner(false), 5000);
  }), [router]);

  // Writers to follow — derive from feed items already in memory; no new API call needed.
  const writersToFollow = useMemo(() => {
    if (!session?.user) return [];
    const seen = new Set<string>();
    const writers: Array<{ username: string; displayName: string }> = [];
    for (const item of items) {
      if (!item.communityAuthorUsername) continue;
      const uname = item.communityAuthorUsername.toLowerCase();
      if (followedUsernames.has(uname) || seen.has(uname)) continue;
      seen.add(uname);
      writers.push({
        username: item.communityAuthorUsername,
        displayName: (item as any).communityAuthor ?? item.communityAuthorUsername,
      });
      if (writers.length >= 3) break;
    }
    return writers;
  }, [items, followedUsernames, session?.user]);

  const followUser = useCallback(async (username: string) => {
    setFollowedUsernames(prev => new Set([...prev, username.toLowerCase()]));
    try {
      await fetch("/api/connect/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
    } catch {}
  }, []);

  const visible = sorted.slice(0, visibleCount);
  const hasMore = visibleCount < sorted.length;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) setVisibleCount(n => n + 20);
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, filtered.length]);

  const handleTagClick = useCallback((tag: string) => {
    setActiveType("community");
    setActiveTag(prev => prev === tag ? "" : tag);
    setVisibleCount(20);
  }, []);

  // Tab handlers — each tab is exclusive; clicking the active one is a no-op
  const handleAllPosts = () => {
    if (!forYou && !followingFilter && !activeTemplate) return;
    setForYou(false);
    setFollowingFilter(false);
    setActiveTemplate("");
    setActiveType("all");
    setActiveTag("");
    setActiveCategory("");
    setVisibleCount(20);
  };
  const handleFollowing = () => {
    if (followingFilter) return;
    setFollowingFilter(true);
    setForYou(false);
    setActiveTemplate("");
    setActiveType("all");
    setActiveTag("");
    setActiveCategory("");
    setVisibleCount(20);
  };
  const handleForYou = () => {
    if (forYou) return;
    setForYou(true);
    setFollowingFilter(false);
    setActiveTemplate("");
    setActiveType("all");
    setActiveTag("");
    setActiveCategory("");
    setVisibleCount(20);
  };
  const handleTemplate = (key: string) => {
    if (activeTemplate === key) {
      setActiveTemplate("");
      setActiveType("all");
    } else {
      setActiveTemplate(key);
      setActiveType("community");
      setForYou(false);
      setFollowingFilter(false);
      setActiveTag("");
      setActiveCategory("");
    }
    setVisibleCount(20);
  };


  return (
    <div style={{ background: "var(--feed-bg, #f7f8fb)" }}>
      <div className="pulse-layout pulse-layout--feed">

        {/* ── Center Timeline ── */}
        <main className="pulse-timeline">
        <div className="pulse-timeline-inner">
          {/* Interests nudge */}
          {session && !hasInterests && (
            <div style={{ margin: "0.75rem 1.25rem", padding: "0.75rem 1rem", background: "var(--paper-deep, #f2f2f2)", border: "1px solid var(--rule-dark)", borderRadius: "var(--radius-lg)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--mute)", lineHeight: 1.5 }}>
                <strong style={{ color: "var(--ink)" }}>Personalise your feed</strong> — pick your interests for a Trending view.
              </p>
              <Link href="/member/settings/interests" style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--ink)", whiteSpace: "nowrap", textDecoration: "none", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                Set interests →
              </Link>
            </div>
          )}

          {/* Composer launcher */}
          {session?.user && (
            <div className="cql-box">
              <div className="cql-header">
                <div className="cql-header-left">
                  <div className="composer-box-avatar">
                    {(session.user as any)?.avatarUrl ? (
                      <img src={(session.user as any).avatarUrl} alt="" />
                    ) : (
                      (session.user?.name ?? (session.user as any)?.displayName ?? "?")
                        .split(" ").slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()
                    )}
                  </div>
                  <span className="cql-prompt">Start a post</span>
                </div>
                <span className="cql-nudge">Tap a format</span>
              </div>
              <div className="cql-pills">
                {COMPOSER_PILLS.map((pill) => (
                  <button
                    key={pill.tab}
                    type="button"
                    className="cql-pill"
                    onClick={() => openComposer(pill.tab)}
                  >
                    <span className="cql-pill-icon" style={{ background: pill.bg, borderColor: pill.border }}><pill.Icon size={14} strokeWidth={2} /></span>
                    <span className="cql-pill-text">
                      <span className="cql-pill-label">{pill.label}</span>
                      <span className="cql-pill-sub">{pill.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {newPostBanner && (
            <div
              role="status"
              aria-live="polite"
              style={{
                position: "fixed", bottom: 24, right: 24, zIndex: 1000,
                display: "flex", alignItems: "center", gap: 10,
                padding: "11px 16px",
                background: "var(--ink)", color: "var(--paper)",
                borderRadius: "var(--radius-2xl)",
                fontSize: "0.82rem", fontWeight: 600, letterSpacing: "0.01em",
                boxShadow: "0 4px 20px rgba(0,0,0,.28)",
                animation: "hpv3-toast-in .22s ease",
              }}
            >
              <span>Your post is live! Refreshing feed…</span>
              <button
                type="button"
                onClick={() => setNewPostBanner(false)}
                aria-label="Dismiss"
                style={{ background: "none", border: "none", color: "var(--paper)", opacity: 0.6, cursor: "pointer", fontSize: "1rem", lineHeight: 1, padding: 0, marginLeft: 2 }}
              >✕</button>
            </div>
          )}

          {/* Feed tabs — post type picker button + Sort by */}
          <div className="feed-tabs">
            <div className="feed-type-wrapper">
              {(() => {
                const activeTab = TEMPLATE_TABS.find(t => t.key === activeTemplate);
                const label = activeTab ? activeTab.label : "All Posts";
                const isFiltered = !!(activeTemplate);
                return (
                  <button
                    type="button"
                    className={`feed-type-btn${isFiltered ? " feed-type-btn--active" : ""}`}
                    onClick={() => setFeedTypeSheetOpen(v => !v)}
                    aria-haspopup="listbox"
                    aria-expanded={feedTypeSheetOpen}
                  >
                    {label}
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true" style={{ transform: feedTypeSheetOpen ? "rotate(180deg)" : undefined, transition: "transform 0.15s" }}>
                      <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </button>
                );
              })()}

              {feedTypeSheetOpen && (
                <>
                  <div className="feed-type-overlay" aria-hidden="true" onClick={() => setFeedTypeSheetOpen(false)} />
                  <div role="listbox" aria-label="Filter by post type" className="feed-type-sheet">
                    <div className="feed-type-sheet-list">
                      <button
                        type="button"
                        role="option"
                        aria-selected={!activeTemplate}
                        className={`feed-type-row${!activeTemplate ? " feed-type-row--active" : ""}`}
                        onClick={() => { handleAllPosts(); setFeedTypeSheetOpen(false); }}
                      >
                        <span className="feed-type-row-label">All Posts</span>
                        {!activeTemplate && (
                          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path d="M2.5 8.5l3.5 3.5 7-7" stroke="var(--ochre)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        )}
                      </button>
                      {TEMPLATE_TABS.map(tab => (
                        <button
                          key={tab.key}
                          type="button"
                          role="option"
                          aria-selected={activeTemplate === tab.key}
                          className={`feed-type-row${activeTemplate === tab.key ? " feed-type-row--active" : ""}`}
                          onClick={() => { handleTemplate(tab.key); setFeedTypeSheetOpen(false); }}
                        >
                          <span className="feed-type-row-label">
                            <tab.Icon size={12} strokeWidth={2} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: 4 }} /> {tab.label}
                          </span>
                          {activeTemplate === tab.key && (
                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                              <path d="M2.5 8.5l3.5 3.5 7-7" stroke="var(--ochre)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="feed-sort">
              <label htmlFor="feed-sort-select" className="feed-sort-label" aria-label="Sort by">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                  <path d="M2 4h12M4 8h8M6 12h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </label>
              <select
                id="feed-sort-select"
                className="feed-sort-select"
                value={sortBy}
                onChange={e => setSortBy(e.target.value as "recent" | "top")}
                aria-label="Sort by"
              >
                <option value="recent">Most Recent</option>
                <option value="top">Top Discussions</option>
              </select>
            </div>
          </div>

          {activeTag && SECTION_HUB_SLUGS[activeTag] && (
            <Link
              href={`/hub/${SECTION_HUB_SLUGS[activeTag]}`}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                margin: "0 1.25rem 0.75rem",
                padding: "0.7rem 1rem",
                background: "var(--paper-deep, #f2f2f2)",
                border: "1px solid var(--rule-dark)",
                borderRadius: "var(--radius-lg)",
                textDecoration: "none",
              }}
            >
              <span style={{ fontSize: "0.8rem", color: "var(--ink)", fontWeight: 600 }}>
                Join the {activeTag} Hub →
              </span>
              <span style={{ fontSize: "0.68rem", color: "var(--mute)" }}>
                Every {activeTag} post lands here too
              </span>
            </Link>
          )}

          {/* Following tab empty state */}
          {followingFilter && visible.length === 0 && (
            <div style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
              <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--ink)", margin: "0 0 8px" }}>
                Nobody to follow yet
              </p>
              <p style={{ fontSize: "0.8rem", color: "var(--mute)", margin: "0 0 16px" }}>
                Follow people to see their posts here.
              </p>
              <Link href="/discover" style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--ochre)", textDecoration: "none" }}>
                Find people to follow →
              </Link>
            </div>
          )}

          {/* Feed items */}
          {(!followingFilter || visible.length > 0) && visible.length === 0 ? (
            <div style={{ color: "var(--mute, #aaa)", textAlign: "center", padding: "4rem 0", fontSize: "0.85rem" }}>
              Nothing here yet — check back soon.
            </div>
          ) : (
            <>
              {visible.slice(0, 5).map(item => (
                <FeedCard
                  key={item.id}
                  item={item}
                  onTagClick={handleTagClick}
                  interestMatch={forYou && hasInterests && matchesInterests(item, interestTagSet)}
                  onDelete={(id) => setItems(prev => prev.filter(i => i.id !== id))}
                />
              ))}
              {visible.length > 5 && session?.user && <StoopReminderCard />}
              {visible.slice(5).map(item => (
                <FeedCard
                  key={item.id}
                  item={item}
                  onTagClick={handleTagClick}
                  interestMatch={forYou && hasInterests && matchesInterests(item, interestTagSet)}
                  onDelete={(id) => setItems(prev => prev.filter(i => i.id !== id))}
                />
              ))}
            </>
          )}

          <div ref={sentinelRef} style={{ height: "1px" }} />
          {hasMore && (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--mute, #bbb)", fontSize: "0.78rem" }}>Loading…</div>
          )}
        </div>
        </main>

        {/* ── Right Sidebar ── */}
        <aside className="pulse-sidebar-right">

          {/* Stoops Near You */}
          <StoopsNearYouWidget />

          {/* Trending Now */}
          {trendingDirectory.length > 0 && (
            <div className="pf-sidebar-section">
              <div className="pf-section-header">
                <div className="pf-section-title-row">
                  <span className="pf-section-icon"><Flame size={15} strokeWidth={2} /></span>
                  <h3 className="pf-section-title">Trending Now</h3>
                </div>
              </div>
              {trendingDirectory.map(entry => (
                <Link key={entry.id} href={`/directory/${entry.slug}`} className="pf-trending-card">
                  <div className="pf-trending-emoji">{(() => { const I = DIR_TYPE_ICON[entry.type] ?? Sparkles; return <I size={15} strokeWidth={1.5} />; })()}</div>
                  <div style={{ minWidth: 0 }}>
                    <p className="pf-trending-name">{entry.title}</p>
                    {entry.reviewCount > 0 && (
                      <p className="pf-trending-meta">{entry.reviewCount} post{entry.reviewCount !== 1 ? "s" : ""}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Hubs — # hashtag-style navigation to topic communities */}
          <div className="pf-sidebar-section">
            <div className="pf-section-header">
              <div className="pf-section-title-row">
                <h3 className="pf-section-title">Explore Hubs</h3>
              </div>
            </div>
            <div className="pf-hub-chips">
              {Object.entries(SECTION_HUB_SLUGS).map(([name, slug]) => (
                <Link key={slug} href={`/hub/${slug}`} className="pf-hub-chip">
                  #{name}
                </Link>
              ))}
            </div>
          </div>

          {/* Trending hint for users with interests who are on All Posts */}
          {hasInterests && !forYou && !followingFilter && (
            <div className="pulse-foryou-hint">
              <p style={{ fontWeight: 700, color: "var(--ink)", marginBottom: 6 }}>
                Personalised feed ready
              </p>
              <p>Switch to Trending to see content ranked by your interests.</p>
              <button
                type="button"
                onClick={handleForYou}
                style={{
                  background: "var(--ochre)", color: "#fff", border: "none",
                  borderRadius: 999, padding: "8px 10px", width: "100%",
                  fontSize: "0.7rem", fontWeight: 600, cursor: "pointer",
                  fontFamily: "inherit", letterSpacing: ".06em", marginTop: 8,
                }}
              >
                Trending →
              </button>
            </div>
          )}

          <div style={{ marginTop: "2rem", paddingTop: "1rem", borderTop: "1px solid var(--rule, #e8e2d8)" }}>
            <p style={{ margin: 0, fontSize: "0.68rem", color: "var(--mute)", lineHeight: 1.7 }}>
              © {new Date().getFullYear()} The Moveee. All Rights Reserved.
              <br />
              <Link href="/terms" style={{ color: "var(--mute)" }}>Terms</Link>
              {" · "}
              <Link href="/privacy" style={{ color: "var(--mute)" }}>Privacy</Link>
              {" · "}
              <Link href="/contact" style={{ color: "var(--mute)" }}>Contact</Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
