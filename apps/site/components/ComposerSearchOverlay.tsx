"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Film, Music, BookOpen, MapPin, Gamepad2, Palette } from "lucide-react";
import type { ComposerEntryType, InitialEntry } from "@/components/pulse/ComposerModal";
import "./search-modal.css";

const ENTRY_TYPES: {
  value: ComposerEntryType;
  label: string;
  Icon: React.ComponentType<{ size?: number }>;
  placeholder: string;
  externalSource: string | null;
}[] = [
  { value: "film",  label: "Film",  Icon: Film,     placeholder: "Search films…",        externalSource: "tmdb"         },
  { value: "music", label: "Music", Icon: Music,    placeholder: "Search albums & tracks…", externalSource: "spotify"   },
  { value: "book",  label: "Book",  Icon: BookOpen, placeholder: "Search books…",        externalSource: "google_books" },
  { value: "place", label: "Place", Icon: MapPin,   placeholder: "Search places…",       externalSource: "google_places"},
  { value: "art",   label: "Art",   Icon: Palette,  placeholder: "Search artworks…",     externalSource: null           },
  { value: "game",  label: "Game",  Icon: Gamepad2, placeholder: "Search games…",        externalSource: null           },
];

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
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (entry: InitialEntry) => void;
}

export default function ComposerSearchOverlay({ open, onClose, onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [entryType, setEntryType] = useState<ComposerEntryType>("film");
  const [localResults, setLocalResults] = useState<LocalResult[]>([]);
  const [externalResults, setExternalResults] = useState<ExternalResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [externalLoading, setExternalLoading] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentType = ENTRY_TYPES.find(t => t.value === entryType)!;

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

  // Reset on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setLocalResults([]);
      setExternalResults([]);
      setEntryType("film");
    }
  }, [open]);

  const search = useCallback((q: string, type: ComposerEntryType, extSrc: string | null) => {
    if (localTimer.current) clearTimeout(localTimer.current);
    if (extTimer.current) clearTimeout(extTimer.current);
    if (q.length < 2) { setLocalResults([]); setExternalResults([]); setLoading(false); setExternalLoading(false); return; }

    setLoading(true);
    localTimer.current = setTimeout(() => {
      fetch(`/api/directory/search?q=${encodeURIComponent(q)}&type=${type}`)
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
    search(query, entryType, currentType.externalSource);
  }, [query, entryType]); // eslint-disable-line react-hooks/exhaustive-deps

  function pickLocal(r: LocalResult) {
    onSelect({
      entryType,
      entry: { id: r.id, title: r.title, slug: r.slug, thumbnail: r.thumbnail, city: r.city, about: r.about, previewUrl: r.previewUrl ?? null },
    });
  }

  async function pickExternal(r: ExternalResult) {
    setCreating(r.externalId);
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
  const isEmpty = query.length >= 2 && !loading && !externalLoading && !hasLocal && !hasExternal;

  return (
    <div
      className="sm-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sm-modal" role="dialog" aria-modal="true" aria-label="Find something to post about">
        {/* Search input row */}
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

        {/* Type tabs */}
        <div style={{ display: "flex", gap: 6, padding: "12px 16px 0", overflowX: "auto", scrollbarWidth: "none" }}>
          {ENTRY_TYPES.map(t => (
            <button
              key={t.value}
              type="button"
              className={`sm-chip${entryType === t.value ? " active" : ""}`}
              onClick={() => { setEntryType(t.value); setQuery(""); }}
              style={{ flexShrink: 0 }}
            >
              <t.Icon size={12} />
              {t.label}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="sm-body">
          {query.length < 2 ? (
            <p className="sm-hint">Type to search the directory and {currentType.externalSource ? "external catalogues" : "the community"}.</p>
          ) : isEmpty ? (
            <p className="sm-hint">No results for "{query}" — try a different spelling.</p>
          ) : (
            <div className="sm-results" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
              {/* Local directory hits */}
              {hasLocal && localResults.map(r => (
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
                    <div className="sm-result-icon" style={{ fontSize: 13 }}>
                      {entryType === "film" ? "🎬" : entryType === "music" ? "🎵" : entryType === "book" ? "📚" : entryType === "place" ? "📍" : entryType === "art" ? "🎨" : "🎮"}
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="sm-result-title">{r.title}</p>
                    {r.about && <p className="sm-result-meta">{r.about}</p>}
                  </div>
                </button>
              ))}

              {/* External catalogue hits */}
              {hasExternal && (
                <>
                  {hasLocal && <div style={{ height: 1, background: "var(--rule, rgba(20,17,13,.1))", margin: "10px 0" }} />}
                  {externalResults.map(r => (
                    <button
                      key={`ext-${r.externalId}`}
                      type="button"
                      className="sm-result-row"
                      style={{ width: "100%", background: "none", border: "none", cursor: creating === r.externalId ? "wait" : "pointer", textAlign: "left", opacity: creating === r.externalId ? 0.5 : 1 }}
                      onClick={() => { if (!creating) pickExternal(r); }}
                      disabled={!!creating}
                    >
                      {r.coverUrl ? (
                        <img src={r.coverUrl} alt="" className="sm-result-icon" style={{ objectFit: "cover", borderRadius: "var(--radius-md, 4px)" }} />
                      ) : (
                        <div className="sm-result-icon" style={{ fontSize: 13 }}>
                          {entryType === "film" ? "🎬" : entryType === "music" ? "🎵" : entryType === "book" ? "📚" : entryType === "place" ? "📍" : entryType === "art" ? "🎨" : "🎮"}
                        </div>
                      )}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="sm-result-title">{r.title}</p>
                        <p className="sm-result-meta">{[r.about, r.year].filter(Boolean).join(" · ")}</p>
                      </div>
                      {creating === r.externalId && (
                        <span style={{ fontSize: 11, color: "var(--mute)", flexShrink: 0 }}>Adding…</span>
                      )}
                    </button>
                  ))}
                </>
              )}

              {(loading || externalLoading) && (
                <p className="sm-hint" style={{ marginTop: 10 }}>Searching…</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
