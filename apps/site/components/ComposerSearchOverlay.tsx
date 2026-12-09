"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { LayoutGrid, Film, Music, BookOpen, MapPin, Gamepad2, Palette } from "lucide-react";
import type { ComposerEntryType, InitialEntry } from "@/components/pulse/ComposerModal";
import "./search-modal.css";

type SearchType = ComposerEntryType | "all";

const ENTRY_TYPES: {
  value: SearchType;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
  placeholder: string;
  hint: string;
  externalSource: string | null;
}[] = [
  { value: "all",   label: "All",   Icon: LayoutGrid, placeholder: "Search films, music, books…", hint: "Search films, music, books, places and more.",       externalSource: "all"          },
  { value: "film",  label: "Film",  Icon: Film,       placeholder: "Search films…",               hint: "Search the directory and TMDB.",                    externalSource: "tmdb"         },
  { value: "music", label: "Music", Icon: Music,      placeholder: "Search albums & tracks…",     hint: "Search the directory and Spotify.",                 externalSource: "spotify"      },
  { value: "book",  label: "Book",  Icon: BookOpen,   placeholder: "Search books…",               hint: "Search the directory and Google Books.",            externalSource: "google_books" },
  { value: "place", label: "Place", Icon: MapPin,     placeholder: "Search places…",              hint: "Search the directory and Google Places.",           externalSource: "google_places"},
  { value: "art",   label: "Art",   Icon: Palette,    placeholder: "Search artworks…",            hint: "Search the community art directory.",               externalSource: null           },
  { value: "game",  label: "Game",  Icon: Gamepad2,   placeholder: "Search games…",               hint: "Search the community games directory.",             externalSource: null           },
];

function sourceKeyToEntryType(key?: string): ComposerEntryType {
  if (key === "tmdb") return "film";
  if (key === "spotify") return "music";
  if (key === "google_books") return "book";
  if (key === "google_places") return "place";
  return "film";
}

interface LocalResult {
  id: number;
  title: string;
  slug: string;
  type: string;
  thumbnail: string | null;
  about?: string;
  city?: string;
  previewUrl?: string | null;
}

interface ExternalResult {
  externalId: string;
  title: string;
  about?: string;
  year?: string;
  coverUrl?: string | null;
  _sourceKey?: string;
  _sourceType?: string;
  _sourceLabel?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (entry: InitialEntry) => void;
}


export default function ComposerSearchOverlay({ open, onClose, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState<SearchType>("all");
  const [localResults, setLocalResults] = useState<LocalResult[]>([]);
  const [externalResults, setExternalResults] = useState<ExternalResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [externalLoading, setExternalLoading] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentType = ENTRY_TYPES.find(t => t.value === searchType)!;

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 60);
      return () => { document.body.style.overflow = ""; };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setLocalResults([]);
      setExternalResults([]);
      setSearchType("all");
    }
  }, [open]);

  const search = useCallback((q: string, type: SearchType, extSrc: string | null) => {
    if (localTimer.current) clearTimeout(localTimer.current);
    if (extTimer.current) clearTimeout(extTimer.current);
    if (q.length < 2) {
      setLocalResults([]); setExternalResults([]);
      setLoading(false); setExternalLoading(false);
      return;
    }
    setLoading(true);
    localTimer.current = setTimeout(() => {
      const params = new URLSearchParams({ q });
      if (type !== "all") params.set("type", type);
      fetch(`/api/directory/search?${params}`)
        .then(r => r.ok ? r.json() : [])
        .then(data => setLocalResults(Array.isArray(data) ? data : []))
        .catch(() => setLocalResults([]))
        .finally(() => setLoading(false));
    }, 300);

    if (extSrc) {
      setExternalLoading(true);
      extTimer.current = setTimeout(() => {
        fetch(`/api/external/${extSrc}/search?q=${encodeURIComponent(q)}`)
          .then(r => r.ok ? r.json() : [])
          .then(data => setExternalResults(Array.isArray(data) ? data : []))
          .catch(() => setExternalResults([]))
          .finally(() => setExternalLoading(false));
      }, 350);
    } else {
      setExternalResults([]);
    }
  }, []);

  useEffect(() => {
    search(query, searchType, currentType.externalSource);
  }, [query, searchType]); // eslint-disable-line react-hooks/exhaustive-deps

  function pickLocal(r: LocalResult) {
    const entryType: ComposerEntryType =
      (["film","music","book","place","art","game"].includes(r.type) ? r.type : "film") as ComposerEntryType;
    onSelect({
      entryType,
      entry: { id: r.id, title: r.title, slug: r.slug, thumbnail: r.thumbnail, city: r.city, about: r.about, previewUrl: r.previewUrl ?? null },
    });
  }

  async function pickExternal(r: ExternalResult) {
    setCreating(r.externalId);
    const entryType: ComposerEntryType =
      searchType !== "all" ? (searchType as ComposerEntryType) : sourceKeyToEntryType(r._sourceKey);
    try {
      const res = await fetch("/api/directory/quick-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: r.title,
          type: r._sourceType ?? entryType,
          about: r.about ?? "",
          thumbnail: r.coverUrl ?? null,
          externalId: r.externalId,
          sourceKey: r._sourceKey ?? null,
        }),
      });
      if (!res.ok) throw new Error("failed");
      const created = await res.json();
      onSelect({
        entryType,
        entry: { id: created.id, title: r.title, slug: created.slug ?? "", thumbnail: r.coverUrl ?? null, about: r.about },
      });
    } catch {
      // silent — user can retry
    } finally {
      setCreating(null);
    }
  }

  if (!open) return null;

  const hasLocal = localResults.length > 0;
  const hasExternal = externalResults.length > 0;
  const isBusy = loading || externalLoading;
  const isEmpty = query.length >= 2 && !isBusy && !hasLocal && !hasExternal;

  // Group external results by _sourceLabel when in "all" mode
  const groupedExternal: { label: string; items: ExternalResult[] }[] = [];
  if (searchType === "all" && hasExternal) {
    for (const r of externalResults) {
      const label = r._sourceLabel ?? "External";
      const existing = groupedExternal.find(g => g.label === label);
      if (existing) existing.items.push(r);
      else groupedExternal.push({ label, items: [r] });
    }
  }

  return (
    <div
      className="sm-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sm-modal" role="dialog" aria-modal="true" aria-label="Find something to post about">
        {/* Search input */}
        <div className="sm-input-row">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="sm-input"
            placeholder={currentType.placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
          <button type="button" className="sm-close" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* Type tabs — sticky below input row; icons only on mobile via .cso-chip-label */}
        <div className="cso-tabs-row">
          {ENTRY_TYPES.map(t => (
            <button
              key={t.value}
              type="button"
              className={`sm-chip${searchType === t.value ? " active" : ""}`}
              onClick={() => { setSearchType(t.value); setQuery(""); }}
              style={{ flexShrink: 0, gap: 5 }}
            >
              <t.Icon size={13} />
              <span className="cso-chip-label">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Results area */}
        <div className="sm-body">
          {query.length < 2 ? (
            <p className="sm-hint">{currentType.hint}</p>
          ) : isEmpty ? (
            <p className="sm-hint">No results for "{query}" — try a different spelling.</p>
          ) : (
            <div className="sm-results" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
              {/* Local directory hits */}
              {localResults.map(r => {
                const FallbackIcon = ENTRY_TYPES.find(t => t.value === r.type)?.Icon ?? LayoutGrid;
                return (
                <button
                  key={`local-${r.id}`}
                  type="button"
                  className="sm-result-row"
                  style={{ width: "100%", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                  onClick={() => pickLocal(r)}
                >
                  {r.thumbnail ? (
                    <img src={r.thumbnail} alt="" className="sm-result-icon" style={{ objectFit: "cover", borderRadius: "var(--radius-md, 4px)" }} />
                  ) : (
                    <div className="sm-result-icon sm-result-icon--empty"><FallbackIcon size={15} strokeWidth={1.5} /></div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="sm-result-title">{r.title}</p>
                    {(r.about || r.city) && <p className="sm-result-meta">{r.about ?? r.city}</p>}
                  </div>
                </button>
                );
              })}

              {/* External hits — grouped in "all" mode, flat otherwise */}
              {hasExternal && hasLocal && <div style={{ height: 1, background: "var(--rule, rgba(20,17,13,.1))", margin: "10px 0" }} />}

              {searchType === "all" ? groupedExternal.map(group => (
                <div key={group.label}>
                  <p className="sm-filter-label" style={{ marginTop: hasLocal || groupedExternal.indexOf(group) > 0 ? 14 : 0 }}>{group.label}</p>
                  {group.items.map(r => <ExternalRow key={r.externalId} r={r} creating={creating} onPick={pickExternal} />)}
                </div>
              )) : externalResults.map(r => (
                <ExternalRow key={r.externalId} r={r} creating={creating} onPick={pickExternal} />
              ))}

              {isBusy && <p className="sm-hint" style={{ marginTop: 10 }}>Searching…</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ExternalRow({ r, creating, onPick }: { r: ExternalResult; creating: string | null; onPick: (r: ExternalResult) => void }) {
  const FallbackIcon = ENTRY_TYPES.find(t => t.value === sourceKeyToEntryType(r._sourceKey))?.Icon ?? LayoutGrid;
  return (
    <button
      type="button"
      className="sm-result-row"
      style={{ width: "100%", background: "none", border: "none", cursor: creating === r.externalId ? "wait" : "pointer", textAlign: "left", opacity: creating === r.externalId ? 0.5 : 1 }}
      onClick={() => { if (!creating) onPick(r); }}
      disabled={!!creating}
    >
      {r.coverUrl ? (
        <img src={r.coverUrl} alt="" className="sm-result-icon" style={{ objectFit: "cover", borderRadius: "var(--radius-md, 4px)" }} />
      ) : (
        <div className="sm-result-icon sm-result-icon--empty"><FallbackIcon size={15} strokeWidth={1.5} /></div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="sm-result-title">{r.title}</p>
        <p className="sm-result-meta">{[r.about, r.year].filter(Boolean).join(" · ")}</p>
      </div>
      {creating === r.externalId && <span style={{ fontSize: 11, color: "var(--mute)", flexShrink: 0 }}>Adding…</span>}
    </button>
  );
}
