"use client";

import { useState, useEffect, useRef } from "react";
import { BookOpen, Music2, Film, UtensilsCrossed, MapPin, type LucideIcon } from "lucide-react";

interface TasteItem {
  id: number;
  slug: string;
  date: string;
  title: string;
  creator: string;
  cover_url: string;
  rating: number;
  shelf_status: string;
  link?: string;
}

interface TastesData {
  books: TasteItem[];
  music: TasteItem[];
  film: TasteItem[];
  food: TasteItem[];
  places: TasteItem[];
}

interface Props {
  username: string;
}

const SECTION_META: Record<string, { label: string; Icon: LucideIcon; creatorLabel: string }> = {
  books:  { label: "Books",   Icon: BookOpen,        creatorLabel: "by" },
  music:  { label: "Music",   Icon: Music2,          creatorLabel: "by" },
  film:   { label: "Film",    Icon: Film,            creatorLabel: "dir." },
  food:   { label: "Food",    Icon: UtensilsCrossed, creatorLabel: "at" },
  places: { label: "Places",  Icon: MapPin,          creatorLabel: "" },
};

const SHELF_STATUS_COLORS: Record<string, string> = {
  "Finished":       "var(--ochre)",
  "Listened":       "var(--ochre)",
  "Watched":        "var(--ochre)",
  "Currently Reading": "#2563eb",
  "Reading":        "#2563eb",
  "Want to Read":   "var(--mute)",
  "Want to Listen": "var(--mute)",
  "Want to Watch":  "var(--mute)",
};

function StarRow({ rating }: { rating: number }) {
  if (!rating) return null;
  return (
    <div className="tst-stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M6 1l1.39 2.82L10.5 4.27l-2.25 2.19.53 3.1L6 8l-2.78 1.56.53-3.1L1.5 4.27l3.11-.45z"
            fill={n <= rating ? "var(--ochre)" : "rgba(42,36,28,.18)"}
          />
        </svg>
      ))}
    </div>
  );
}

function TasteCard({ item, section }: { item: TasteItem; section: string }) {
  const meta = SECTION_META[section];
  const statusColor = SHELF_STATUS_COLORS[item.shelf_status] ?? "var(--mute)";
  const href = item.link ?? `/community/${item.slug}`;

  return (
    <a href={href} className="tst-card" aria-label={`${item.title}${item.creator ? ` ${meta.creatorLabel} ${item.creator}` : ""}`}>
      <div className={`tst-card-cover${(section === "books" || section === "film") ? " tst-card-cover--portrait" : ""}`}>
        {item.cover_url ? (
          <img src={item.cover_url} alt={item.title} className="tst-card-img" loading="lazy" />
        ) : (
          <div className="tst-card-placeholder">
            <meta.Icon size={22} strokeWidth={1.5} style={{ color: "var(--mute)" }} />
          </div>
        )}
        {item.shelf_status && (
          <div className="tst-card-status" style={{ color: statusColor }}>
            {item.shelf_status}
          </div>
        )}
      </div>
      <div className="tst-card-body">
        <p className="tst-card-title">{item.title}</p>
        {item.creator && (
          <p className="tst-card-creator">
            {meta.creatorLabel && <span className="tst-card-creator-prefix">{meta.creatorLabel} </span>}
            {item.creator}
          </p>
        )}
        <StarRow rating={item.rating} />
      </div>
    </a>
  );
}

function TasteCarousel({ items, section }: { items: TasteItem[]; section: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const meta = SECTION_META[section];

  if (!items.length) return null;

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "right" ? 240 : -240, behavior: "smooth" });
  };

  return (
    <div className="tst-section">
      <div className="tst-section-header">
        <h3 className="tst-section-title">
          <meta.Icon size={14} strokeWidth={2} className="tst-section-emoji" aria-hidden="true" />
          {meta.label}
          <span className="tst-section-count">{items.length}</span>
        </h3>
        <div className="tst-scroll-btns" aria-hidden="true">
          <button className="tst-scroll-btn" onClick={() => scroll("left")} tabIndex={-1} aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <button className="tst-scroll-btn" onClick={() => scroll("right")} tabIndex={-1} aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>
      </div>
      <div className="tst-carousel" ref={scrollRef}>
        {items.map((item) => (
          <TasteCard key={item.id} item={item} section={section} />
        ))}
      </div>
    </div>
  );
}

export default function ShelfTab({ username }: Props) {
  const [data, setData] = useState<TastesData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/connect/${username}/tastes`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => setData(d ?? { books: [], music: [], film: [], food: [], places: [] }))
      .catch(() => setData({ books: [], music: [], film: [], food: [], places: [] }))
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) {
    return (
      <div className="prf-loading">
        {[...Array(2)].map((_, i) => <div key={i} className="prf-skeleton" style={{ height: 180 }} />)}
      </div>
    );
  }

  if (!data) return null;

  const hasAny = Object.values(data).some((arr) => arr.length > 0);
  if (!hasAny) {
    return (
      <div className="prf-empty">
        Nothing logged yet.
      </div>
    );
  }

  return (
    <div className="tst-root">
      <TasteCarousel items={data.books}  section="books"  />
      <TasteCarousel items={data.music}  section="music"  />
      <TasteCarousel items={data.film}   section="film"   />
      <TasteCarousel items={data.food}   section="food"   />
      <TasteCarousel items={data.places} section="places" />
    </div>
  );
}
