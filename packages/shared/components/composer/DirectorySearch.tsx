"use client";

import { useState, useRef, useEffect } from "react";
import AudioPreviewButton from "../pulse/AudioPreviewButton";

interface DirectoryResult {
  id: number;
  title: string;
  slug: string;
  type: string;
  thumbnail: string | null;
  city?: string;
  /** Generic labelled bio field — Author for books, Artist for music,
   * Director for film, … whatever aboutFieldLabel was set to. */
  about?: string;
  /** iTunes 30s track preview (Music Review only). */
  previewUrl?: string | null;
  /** TMDB genres pre-mapped to the composer's own FILM_GENRES vocabulary
   * (Film Review only) — a suggestion to pre-select genre chips with, not a
   * final answer; the reviewer can still add/remove freely. */
  genres?: string[];
}

/** Normalized shape every /api/external/{source}/search proxy returns,
 * regardless of the upstream API's own response shape. */
interface ExternalResult {
  externalId: string;
  title: string;
  about?: string;
  year?: string;
  coverUrl?: string | null;
  genres?: string[];
  /** Real synopsis/overview from the upstream API (Google Books, TMDB) —
   * absent for sources that don't return one (iTunes). */
  description?: string;
  /** Structured infobox fields — stored as dir_infobox_* meta via quick-create. */
  infobox?: Record<string, string>;
  /** Google Places only — parsed city, coordinates. */
  city?: string;
  lat?: number | null;
  lng?: number | null;
  /** Set by /api/external/all/search to identify the sub-source (tmdb, spotify, etc.) */
  _sourceKey?: "tmdb" | "spotify" | "google_books" | "google_places";
  /** Set by /api/external/all/search — the entry_type to use for quick-create */
  _sourceType?: string;
  /** Set by /api/external/all/search — section header label shown in the dropdown */
  _sourceLabel?: string;
}

interface CategoryTab {
  label: string;
  typeFilter?: string;
  externalSource?: "google_books" | "spotify" | "tmdb" | "google_places" | "all";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Icon: (props: { size?: number; className?: string }) => any;
}

interface Props {
  value: DirectoryResult | null;
  onChange: (entry: DirectoryResult | null) => void;
  typeFilter?: string;
  placeholder?: string;
  /** Show a labelled field ("Author", "Artist", "Director", …) instead of
   * City on the quick-create form. */
  aboutFieldLabel?: string;
  /** When set, also searches this external catalog alongside the local
   * directory and offers each result as a one-tap create (prefilled
   * title/about/cover, deduped server-side by external ID) — no manual
   * quick-create form needed for these. */
  externalSource?: "google_books" | "spotify" | "tmdb" | "google_places" | "all";
  /** Pre-populate the search input with this text so the user sees relevant
   * results immediately (e.g. artist name when opening Save a Line from an
   * album page). The user can still clear or change it. */
  initialQuery?: string;
  /** When provided, renders a sticky category-filter tab row at the top of
   * the results dropdown so users can switch type without closing the input. */
  categories?: CategoryTab[];
  /** The currently active category label (controlled by parent). */
  selectedCategory?: string;
  /** Called when the user clicks a tab inside the dropdown. */
  onCategoryChange?: (label: string) => void;
}

export default function DirectorySearch({ value, onChange, typeFilter, placeholder, aboutFieldLabel, externalSource, initialQuery, categories, selectedCategory, onCategoryChange }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DirectoryResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  // quick-create city/about step
  const [showCityInput, setShowCityInput] = useState(false);
  const [cityInput, setCityInput] = useState("");
  const [aboutInput, setAboutInput] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // External catalog search (Google Books/iTunes/TMDB)
  const [externalResults, setExternalResults] = useState<ExternalResult[]>([]);
  const [externalLoading, setExternalLoading] = useState(false);
  const [creatingExternalId, setCreatingExternalId] = useState<string | null>(null);
  const externalTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Was silently swallowed before (see selectExternal()'s bare catch) — a
  // failed pick looked identical to a working tap, with zero feedback.
  const [externalError, setExternalError] = useState("");

  // Seed the search input when a pre-fill is provided (e.g. artist from album page)
  useEffect(() => {
    if (initialQuery && !value) {
      setQuery(initialQuery);
      setOpen(true);
    }
  }, [initialQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ q: query });
        if (typeFilter) params.set("type", typeFilter);
        const res = await fetch(`/api/directory/search?${params}`);
        if (res.ok) setResults(await res.json());
      } catch {}
      setLoading(false);
    }, 300);
  }, [query, typeFilter]);

  useEffect(() => {
    if (!externalSource || query.length < 2) { setExternalResults([]); return; }
    if (externalTimerRef.current) clearTimeout(externalTimerRef.current);
    externalTimerRef.current = setTimeout(async () => {
      setExternalLoading(true);
      try {
        const res = await fetch(`/api/external/${externalSource}/search?q=${encodeURIComponent(query)}`);
        if (res.ok) setExternalResults(await res.json());
      } catch {}
      setExternalLoading(false);
    }, 350);
  }, [query, externalSource]);

  function select(entry: DirectoryResult) {
    onChange(entry);
    setQuery("");
    setResults([]);
    setExternalResults([]);
    setOpen(false);
    setShowCityInput(false);
    setCityInput("");
    setAboutInput("");
    setExternalError("");
  }

  async function quickCreate() {
    if (!query.trim()) return;
    setCreating(true);
    setCreateError("");
    try {
      const res = await fetch("/api/directory/quick-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: query.trim(),
          entry_type: typeFilter || "place",
          city: aboutFieldLabel ? undefined : cityInput.trim() || undefined,
          about_label: aboutFieldLabel || undefined,
          about_value: aboutFieldLabel ? aboutInput.trim() || undefined : undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        select({
          id: data.id,
          title: data.title,
          slug: data.slug,
          type: typeFilter || "place",
          thumbnail: null,
          city: aboutFieldLabel ? undefined : cityInput.trim() || undefined,
          about: aboutFieldLabel ? aboutInput.trim() || undefined : undefined,
        });
        // Fire AI enrichment in the background — do not await
        fetch("/api/directory/enrich-stub", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: data.id, title: data.title, entry_type: typeFilter || "place" }),
        }).catch(() => {});
      } else {
        const err = await res.json().catch(() => ({}));
        setCreateError(err?.error || "Couldn't create entry. Please try again.");
      }
    } catch {
      setCreateError("Couldn't create entry. Please try again.");
    }
    setCreating(false);
  }

  async function selectExternal(r: ExternalResult) {
    if (!externalSource) return;
    // For results from the "all" endpoint, use the tagged sub-source for
    // API-specific enrichment (preview, credits, address handling).
    const effectiveSource = r._sourceKey ?? externalSource;
    setCreatingExternalId(r.externalId);
    setExternalError("");
    try {
      // iTunes only — album search results carry no track data, so the
      // 30s preview clip is resolved lazily here, just for the picked
      // album, rather than fanning out one extra call per search result.
      let previewUrl: string | null = null;
      if (effectiveSource === "spotify") {
        const previewRes = await fetch(`/api/external/spotify/preview?albumId=${encodeURIComponent(r.externalId)}`).catch(() => null);
        if (previewRes?.ok) previewUrl = (await previewRes.json())?.previewUrl ?? null;
      }

      // TMDB only — search results carry no crew data, so the director and
      // runtime are resolved lazily here, just for the picked film.
      let about = r.about;
      const infobox: Record<string, string> = { ...(r.infobox ?? {}) };
      if (effectiveSource === "tmdb") {
        const creditsRes = await fetch(`/api/external/tmdb/credits?movieId=${encodeURIComponent(r.externalId)}`).catch(() => null);
        if (creditsRes?.ok) {
          const creditsData = await creditsRes.json();
          if (creditsData?.director) about = creditsData.director;
          if (creditsData?.runtime) infobox.runtime = creditsData.runtime;
        }
      }

      // Google Places — the `about` field carries the formatted address, not
      // a person/creator description; store it in the infobox as `address` so
      // it shows under the "Address" infobox row on the place page, and pass
      // city/lat/lng as dedicated params that handle_quick_create already knows.
      let locationCity: string | undefined;
      let locationLat: number | undefined;
      let locationLng: number | undefined;
      if (effectiveSource === "google_places") {
        if (r.about) infobox.address = r.about;
        locationCity = r.city || undefined;
        locationLat  = r.lat ?? undefined;
        locationLng  = r.lng ?? undefined;
        about = undefined; // address is not a creator/author field
      }

      // _sourceType is set by the "all" endpoint and carries the correct
      // entry_type for quick-create. Fall back to typeFilter for single-source.
      const entryType = r._sourceType || typeFilter || "place";

      const res = await fetch("/api/directory/quick-create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: r.title,
          entry_type: entryType,
          about_label: aboutFieldLabel || undefined,
          about_value: about || undefined,
          city: locationCity,
          location_lat: locationLat,
          location_lng: locationLng,
          external_source: effectiveSource,
          external_id: r.externalId,
          cover_image_url: r.coverUrl || undefined,
          preview_url: previewUrl || undefined,
          excerpt: r.description || undefined,
          infobox: Object.keys(infobox).length ? infobox : undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        select({
          id: data.id,
          title: data.title,
          slug: data.slug,
          type: entryType,
          thumbnail: r.coverUrl || null,
          about: data.about || r.about || undefined,
          previewUrl: data.previewUrl ?? previewUrl ?? null,
          genres: r.genres,
        });
      } else {
        const err = await res.json().catch(() => ({}));
        setExternalError(err?.error || "Couldn't add this — please try again.");
      }
    } catch {
      setExternalError("Couldn't reach the server. Check your connection and try again.");
    }
    setCreatingExternalId(null);
  }

  if (value) {
    return (
      <div className="composer-dir-selected">
        {value.thumbnail && <img src={value.thumbnail} alt="" className="composer-dir-selected-thumb" />}
        <span className="composer-dir-selected-name">
          {value.title}
          {value.about && <span className="composer-dir-selected-city">, {value.about}</span>}
          {!value.about && value.city && <span className="composer-dir-selected-city">, {value.city}</span>}
        </span>
        {value.previewUrl && <AudioPreviewButton src={value.previewUrl} />}
        <button type="button" className="composer-dir-clear" onClick={() => onChange(null)}>×</button>
      </div>
    );
  }

  const externalSourceLabel =
    externalSource === "google_books" ? "Google Books" :
    externalSource === "spotify" ? "iTunes" :
    externalSource === "google_places" ? "Google Maps" :
    externalSource === "all" ? "All sources" :
    "TMDB";

  // For "all" source: group results by their _sourceLabel so they render in
  // labelled sections (Film, Music, Books, Places) instead of a flat list.
  const groupedExternalResults: [string, ExternalResult[]][] =
    externalSource === "all"
      ? Array.from(
          externalResults.reduce((map, r) => {
            const lbl = r._sourceLabel ?? "Other";
            if (!map.has(lbl)) map.set(lbl, []);
            map.get(lbl)!.push(r);
            return map;
          }, new Map<string, ExternalResult[]>())
        )
      : [];

  return (
    <div className="composer-dir-search">
      <input
        type="text"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setShowCityInput(false); setCityInput(""); setAboutInput(""); setCreateError(""); setExternalError(""); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder ?? "Search the directory..."}
        className="composer-dir-input"
      />
      {open && query.length >= 2 && !showCityInput && (
        <div className="composer-dir-dropdown">
          {/* Sticky category tabs */}
          {categories && categories.length > 0 && (
            <div className="composer-dir-tabs">
              {categories.map(({ label, Icon }) => (
                <button
                  key={label}
                  type="button"
                  className={`composer-dir-tab${selectedCategory === label ? " composer-dir-tab--active" : ""}`}
                  onClick={() => onCategoryChange?.(label)}
                >
                  <Icon size={12} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          {loading && <div className="composer-dir-loading">Searching...</div>}

          {results.map((r) => (
            <button key={r.id} type="button" className="composer-dir-result" onClick={() => select(r)}>
              {r.thumbnail && <img src={r.thumbnail} alt="" className="composer-dir-thumb" />}
              <span className="composer-dir-result-text">
                <span className="composer-dir-result-title">{r.title}</span>
                {r.about ? <span className="composer-dir-result-city">{r.about}</span> : r.city && <span className="composer-dir-result-city">{r.city}</span>}
              </span>
              {r.type && <span className="composer-dir-result-type">{r.type}</span>}
            </button>
          ))}

          {externalSource && (externalLoading || externalResults.length > 0) && (
            externalSource === "all" ? (
              <>
                {externalLoading && <div className="composer-dir-loading">Searching all sources…</div>}
                {groupedExternalResults.map(([label, groupItems]) => (
                  <div key={label} className="composer-dir-external-group">
                    <div className="composer-dir-external-label">{label}</div>
                    {groupItems.map((r) => (
                      <button
                        key={r.externalId}
                        type="button"
                        className="composer-dir-result"
                        disabled={creatingExternalId === r.externalId}
                        onClick={() => selectExternal(r)}
                      >
                        {r.coverUrl && <img src={r.coverUrl} alt="" className="composer-dir-thumb" />}
                        <span className="composer-dir-result-text">
                          <span className="composer-dir-result-title">{r.title}</span>
                          {(r.about || r.year) && (
                            <span className="composer-dir-result-city">
                              {[r.about, r.year].filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </span>
                        {creatingExternalId === r.externalId && <span className="composer-dir-result-type">Adding…</span>}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            ) : (
              <div className="composer-dir-external-group">
                <div className="composer-dir-external-label">From {externalSourceLabel}</div>
                {externalLoading && <div className="composer-dir-loading">Searching...</div>}
                {externalResults.map((r) => (
                  <button
                    key={r.externalId}
                    type="button"
                    className="composer-dir-result"
                    disabled={creatingExternalId === r.externalId}
                    onClick={() => selectExternal(r)}
                  >
                    {r.coverUrl && <img src={r.coverUrl} alt="" className="composer-dir-thumb" />}
                    <span className="composer-dir-result-text">
                      <span className="composer-dir-result-title">{r.title}</span>
                      {(r.about || r.year) && (
                        <span className="composer-dir-result-city">
                          {[r.about, r.year].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                    {creatingExternalId === r.externalId && <span className="composer-dir-result-type">Adding…</span>}
                  </button>
                ))}
              </div>
            )
          )}

          {!loading && !externalLoading && (
            <div className="composer-dir-empty">
              {results.length === 0 && externalResults.length === 0 && <span>No matches for &ldquo;{query}&rdquo;.</span>}
              <button
                type="button"
                onClick={() => setShowCityInput(true)}
                className="composer-dir-create-btn"
              >
                + Add &ldquo;{query}&rdquo; manually
              </button>
            </div>
          )}

          {externalError && <div className="composer-dir-create-error">{externalError}</div>}
        </div>
      )}

      {/* Create form renders inline (not inside the absolute dropdown) so it is
          never clipped by a parent overflow:hidden or overflow-y:auto container. */}
      {showCityInput && (
        <div className="composer-dir-city-form">
          {aboutFieldLabel ? (
            <>
              <label className="composer-dir-city-label">{aboutFieldLabel} <span>(optional)</span></label>
              <input
                type="text"
                value={aboutInput}
                onChange={e => setAboutInput(e.target.value)}
                placeholder={aboutFieldLabel}
                className="composer-dir-city-input"
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); quickCreate(); } }}
              />
            </>
          ) : (
            <>
              <label className="composer-dir-city-label">City or neighbourhood <span>(optional)</span></label>
              <input
                type="text"
                value={cityInput}
                onChange={e => setCityInput(e.target.value)}
                placeholder="e.g. London, Lagos, Brixton"
                className="composer-dir-city-input"
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); quickCreate(); } }}
              />
            </>
          )}
          {createError && <div className="composer-dir-create-error">{createError}</div>}
          <div className="composer-dir-city-actions">
            <button
              type="button"
              onClick={quickCreate}
              disabled={creating}
              className="composer-dir-create-btn"
            >
              {creating ? "Creating..." : "Create entry"}
            </button>
            <button
              type="button"
              onClick={() => { setShowCityInput(false); setCityInput(""); setAboutInput(""); setCreateError(""); }}
              className="composer-dir-cancel-btn"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
