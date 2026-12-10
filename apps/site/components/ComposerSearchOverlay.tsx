"use client";

import { useState, useEffect, useRef, useCallback, FormEvent } from "react";
import { LayoutGrid, Film, Music, BookOpen, MapPin, Gamepad2, Palette } from "lucide-react";
import { useSession, signIn } from "next-auth/react";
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

type PendingGate =
  | { kind: "local"; r: LocalResult; entryType: ComposerEntryType }
  | { kind: "external"; r: ExternalResult; entryType: ComposerEntryType };

interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (entry: InitialEntry) => void;
}


export default function ComposerSearchOverlay({ open, onClose, onSelect }: Props) {
  const { status } = useSession();
  const isAuthed = status === "authenticated";

  const [query, setQuery] = useState("");
  const [searchType, setSearchType] = useState<SearchType>("all");
  const [localResults, setLocalResults] = useState<LocalResult[]>([]);
  const [externalResults, setExternalResults] = useState<ExternalResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [externalLoading, setExternalLoading] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);

  // Auth gate state
  const [gated, setGated] = useState<PendingGate | null>(null);
  const [gateEmail, setGateEmail] = useState("");
  const [gateCode, setGateCode] = useState("");
  const [gateStage, setGateStage] = useState<"email" | "code">("email");
  const [gateError, setGateError] = useState("");
  const [gateLoading, setGateLoading] = useState(false);
  const [gateResendIn, setGateResendIn] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const localTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentType = ENTRY_TYPES.find(t => t.value === searchType)!;

  // Reset gate state when overlay opens/closes
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 60);
      return () => { document.body.style.overflow = ""; };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") { if (gated) setGated(null); else onClose(); } };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose, gated]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setLocalResults([]);
      setExternalResults([]);
      setSearchType("all");
      setGated(null);
      setGateEmail("");
      setGateCode("");
      setGateStage("email");
      setGateError("");
    }
  }, [open]);

  // Move focus to code input when gate advances to code stage
  useEffect(() => {
    if (gated && gateStage === "code") setTimeout(() => codeRef.current?.focus(), 60);
  }, [gated, gateStage]);

  // Resend countdown
  useEffect(() => {
    if (gateResendIn <= 0) return;
    const t = setTimeout(() => setGateResendIn(n => n - 1), 1000);
    return () => clearTimeout(t);
  }, [gateResendIn]);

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

  function resolveEntryType(r: LocalResult): ComposerEntryType {
    return (["film","music","book","place","art","game"].includes(r.type) ? r.type : "film") as ComposerEntryType;
  }

  function pickLocal(r: LocalResult) {
    const entryType = resolveEntryType(r);
    if (!isAuthed) {
      setGated({ kind: "local", r, entryType });
      return;
    }
    onSelect({
      entryType,
      entry: { id: r.id, title: r.title, slug: r.slug, thumbnail: r.thumbnail, city: r.city, about: r.about, previewUrl: r.previewUrl ?? null },
    });
  }

  async function pickExternal(r: ExternalResult) {
    const entryType: ComposerEntryType =
      searchType !== "all" ? (searchType as ComposerEntryType) : sourceKeyToEntryType(r._sourceKey);
    if (!isAuthed) {
      setGated({ kind: "external", r, entryType });
      return;
    }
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

  // Resume the pending pick after sign-in (bypasses auth check since sign-in just completed)
  async function resumeAfterSignIn() {
    if (!gated) return;
    const g = gated;
    setGated(null);

    if (g.kind === "local") {
      onSelect({
        entryType: g.entryType,
        entry: { id: g.r.id, title: g.r.title, slug: g.r.slug, thumbnail: g.r.thumbnail, city: g.r.city, about: g.r.about, previewUrl: g.r.previewUrl ?? null },
      });
    } else {
      setCreating(g.r.externalId);
      try {
        const res = await fetch("/api/directory/quick-create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: g.r.title,
            type: g.r._sourceType ?? g.entryType,
            about: g.r.about ?? "",
            thumbnail: g.r.coverUrl ?? null,
            externalId: g.r.externalId,
            sourceKey: g.r._sourceKey ?? null,
          }),
        });
        if (!res.ok) throw new Error("failed");
        const created = await res.json();
        onSelect({
          entryType: g.entryType,
          entry: { id: created.id, title: g.r.title, slug: created.slug ?? "", thumbnail: g.r.coverUrl ?? null, about: g.r.about },
        });
      } catch {
        // silent
      } finally {
        setCreating(null);
      }
    }
  }

  // ── Gate: magic-code flow ──────────────────────────────────────────────────

  async function gateSendCode(addr: string, isResend = false) {
    setGateError("");
    setGateLoading(true);
    try {
      const res = await fetch("/api/auth/magic-otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: addr }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setGateError(data?.error || "Couldn't send a code — try again."); return false; }
      setGateResendIn(30);
      if (isResend) setGateError("");
      return true;
    } catch {
      setGateError("Couldn't reach the server — check your connection.");
      return false;
    } finally {
      setGateLoading(false);
    }
  }

  async function handleGateEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (gateLoading) return;
    const addr = gateEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { setGateError("Enter a valid email address."); return; }
    if (await gateSendCode(addr)) setGateStage("code");
  }

  async function handleGateCodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (gateLoading) return;
    const entered = gateCode.replace(/\D/g, "");
    if (entered.length !== 6) { setGateError("Enter the 6-digit code from your email."); return; }
    setGateError("");
    setGateLoading(true);
    try {
      const vRes = await fetch("/api/auth/magic-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: entered, list: "" }),
      });
      const vData = await vRes.json().catch(() => ({}));
      if (!vRes.ok) {
        const ec = vData?.code ?? "";
        if (ec === "code_expired") setGateError("Code expired — tap 'Send a new code'.");
        else if (ec === "too_many_attempts") setGateError("Too many attempts — request a new code.");
        else setGateError(vData?.error || "That code didn't work — try again.");
        return;
      }
      const result = await signIn("credentials", { otpVerifiedJwt: vData.token, redirect: false });
      if (result?.error) { setGateError("Sign-in failed — try again."); return; }
      await resumeAfterSignIn();
    } catch {
      setGateError("Couldn't reach the server — check your connection.");
    } finally {
      setGateLoading(false);
    }
  }

  function handleGoogleSignIn() {
    if (!gated) return;
    // Persist the pending pick so ComposeFAB can resume it on return
    try {
      const payload = gated.kind === "local"
        ? { kind: "local", entryType: gated.entryType, id: gated.r.id, title: gated.r.title, slug: gated.r.slug, thumbnail: gated.r.thumbnail ?? null, about: gated.r.about ?? null, city: gated.r.city ?? null }
        : { kind: "external", entryType: gated.entryType, externalId: gated.r.externalId, title: gated.r.title, coverUrl: gated.r.coverUrl ?? null, about: gated.r.about ?? null, _sourceType: gated.r._sourceType ?? null, _sourceKey: gated.r._sourceKey ?? null };
      sessionStorage.setItem("csoPendingEntry", JSON.stringify(payload));
    } catch { /* ignore */ }
    signIn("google", { callbackUrl: typeof window !== "undefined" ? window.location.href : "/feed" });
  }

  if (!open) return null;

  const hasLocal = localResults.length > 0;
  const hasExternal = externalResults.length > 0;
  const isBusy = loading || externalLoading;
  const isEmpty = query.length >= 2 && !isBusy && !hasLocal && !hasExternal;

  const groupedExternal: { label: string; items: ExternalResult[] }[] = [];
  if (searchType === "all" && hasExternal) {
    for (const r of externalResults) {
      const label = r._sourceLabel ?? "External";
      const existing = groupedExternal.find(g => g.label === label);
      if (existing) existing.items.push(r);
      else groupedExternal.push({ label, items: [r] });
    }
  }

  // ── Gate title / thumbnail for preview ────────────────────────────────────
  const gateTitle = gated ? (gated.kind === "local" ? gated.r.title : gated.r.title) : "";
  const gateThumb = gated
    ? (gated.kind === "local" ? gated.r.thumbnail : gated.r.coverUrl) ?? null
    : null;

  return (
    <div
      className="sm-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="sm-modal" role="dialog" aria-modal="true" aria-label={gated ? "Sign in to post" : "Find something to post about"}>

        {gated ? (
          /* ── Auth gate — full swap ─────────────────────────────────────── */
          <div className="sm-gate">
            {/* Header row */}
            <div className="sm-gate-header">
              <button type="button" className="sm-gate-back" onClick={() => { setGated(null); setGateStage("email"); setGateEmail(""); setGateCode(""); setGateError(""); }} aria-label="Back to search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
                Back
              </button>
              <button type="button" className="sm-close" onClick={onClose} aria-label="Close">✕</button>
            </div>

            {/* Entry preview */}
            <div className="sm-gate-entry">
              {gateThumb ? (
                <img src={gateThumb} alt="" className="sm-gate-thumb" />
              ) : (
                <div className="sm-gate-thumb sm-gate-thumb--empty" />
              )}
              <div style={{ minWidth: 0 }}>
                <p className="sm-gate-entry-title">{gateTitle}</p>
                <p className="sm-gate-entry-type">{gated.entryType}</p>
              </div>
            </div>

            {/* Headline */}
            <h2 className="sm-gate-headline">Sign in to post</h2>
            <p className="sm-gate-sub">Create a free Moveee account to review, rate and share <strong>{gateTitle}</strong>.</p>

            {/* Magic-code form */}
            {gateStage === "email" ? (
              <form onSubmit={handleGateEmailSubmit} noValidate className="sm-gate-form">
                <input
                  type="email"
                  className="sm-gate-input"
                  placeholder="Your email address"
                  value={gateEmail}
                  onChange={e => { setGateEmail(e.target.value); setGateError(""); }}
                  autoComplete="email"
                  autoFocus
                  disabled={gateLoading}
                />
                {gateError && <p className="sm-gate-error">{gateError}</p>}
                <button type="submit" className="sm-gate-cta" disabled={gateLoading}>
                  {gateLoading ? "Sending…" : "Continue with email"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleGateCodeSubmit} noValidate className="sm-gate-form">
                <p className="sm-gate-sent">We sent a 6-digit code to <strong>{gateEmail}</strong></p>
                <input
                  ref={codeRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="sm-gate-input sm-gate-input--code"
                  placeholder="000000"
                  maxLength={6}
                  value={gateCode}
                  onChange={e => { setGateCode(e.target.value.replace(/\D/g, "")); setGateError(""); }}
                  autoComplete="one-time-code"
                  disabled={gateLoading}
                />
                {gateError && <p className="sm-gate-error">{gateError}</p>}
                <button type="submit" className="sm-gate-cta" disabled={gateLoading}>
                  {gateLoading ? "Verifying…" : "Sign in"}
                </button>
                <button
                  type="button"
                  className="sm-gate-resend"
                  disabled={gateResendIn > 0 || gateLoading}
                  onClick={() => gateSendCode(gateEmail, true)}
                >
                  {gateResendIn > 0 ? `Resend in ${gateResendIn}s` : "Send a new code"}
                </button>
              </form>
            )}

            {/* Divider */}
            <div className="sm-gate-divider"><span>or</span></div>

            {/* Google */}
            <button type="button" className="sm-gate-social" onClick={handleGoogleSignIn}>
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
                <path fill="#4285F4" d="M44.5 20H24v8.5h11.7C34.1 33.1 29.6 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 2.9l6-6C34.4 6.5 29.5 4.5 24 4.5 12.7 4.5 3.5 13.7 3.5 25S12.7 45.5 24 45.5c10.5 0 20-7.5 20-20.5 0-1.4-.1-2.7-.5-5z"/>
                <path fill="#34A853" d="M6.3 14.7l6.6 4.8C14.6 15.1 19 12 24 12c3 0 5.7 1.1 7.8 2.9l6-6C34.4 6.5 29.5 4.5 24 4.5c-7.7 0-14.3 4.4-17.7 10.2z"/>
                <path fill="#FBBC05" d="M24 45.5c5.4 0 10.2-1.8 13.9-4.8l-6.4-5.3C29.5 37 26.9 38 24 38c-5.6 0-10.4-3.8-12-9l-6.6 5.1C8.9 41.4 16 45.5 24 45.5z"/>
                <path fill="#EA4335" d="M44.5 20H24v8.5h11.7c-.8 2.3-2.4 4.3-4.5 5.7l6.4 5.3C41.9 36 44.5 30.5 44.5 25c0-1.4-.1-2.7-.5-5z"/>
              </svg>
              Continue with Google
            </button>
          </div>
        ) : (
          /* ── Normal search view ──────────────────────────────────────────── */
          <>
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
                autoFocus
              />
              <button type="button" className="sm-close" onClick={onClose} aria-label="Close">✕</button>
            </div>

            {/* Type tabs */}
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

            {/* Results */}
            <div className="sm-body">
              {query.length < 2 ? null : isEmpty ? (
                <p className="sm-hint">No results for "{query}" — try a different spelling.</p>
              ) : (
                <div className="sm-results" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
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
          </>
        )}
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
