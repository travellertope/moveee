"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onStoopFilters } from "@/lib/stoopFiltersBus";
import { CountrySelect, CitySelect } from "@/components/LocationSelect";
import StoopDetailPanel from "@/components/connect/StoopDetailPanel";
import StoopPlacesInput from "@/components/connect/StoopPlacesInput";

/* ─── Data types ─────────────────────────────────────────────── */
interface Cluster {
  id: number;
  name: string;
  city: string;
  street: string;
  country: string;
  status: string;
  hostId: number;
  hostName: string;
  hostMechanism: string;
  capacity: number;
  memberCount: number;
  meetingDay: string;
  meetingTime: string;
  venueType: string;
  accessible: boolean;
  category?: string;
  role?: string;
  coverImageUrl?: string | null;
  avatarUrl?: string | null;
}

interface ClusterMember {
  id: number;
  name: string;
  avatarUrl: string;
  role: string;
}

/* ─── Helpers ────────────────────────────────────────────────── */
const AVATAR_COLORS = [
  "#7a241c", "#1976d2", "#2e7d32", "#b38238", "#6b48a8", "#8d6e63",
  "#7b1fa2", "#c2185b", "#00695c", "#37474f", "#283593", "#5d4037",
];
function avatarColor(id: number | string): string {
  const s = String(id);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

const VENUE_LABEL: Record<string, string> = {
  home: "🏠 Home", cafe: "☕ Café", coworking: "🏢 Coworking", other: "📍 Venue",
};

function capitalize(s: string) {
  return s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function capacityBadge(memberCount: number, capacity: number): { label: string; tone: "open" | "filling" | "full" } {
  if (capacity <= 0) return { label: "Open", tone: "open" };
  const pct = memberCount / capacity;
  if (pct >= 1) return { label: "Full", tone: "full" };
  if (pct >= 0.8) {
    const left = capacity - memberCount;
    return { label: `${left} spot${left === 1 ? "" : "s"} left`, tone: "open" };
  }
  if (pct >= 0.6) return { label: "Filling up", tone: "filling" };
  return { label: "Open", tone: "open" };
}

/* Category filter definitions */
export const STOOP_CATEGORIES = [
  { key: "general",         label: "General" },
  { key: "music",           label: "Music & Vinyl" },
  { key: "books",           label: "Books & Reading" },
  { key: "film",            label: "Film & TV" },
  { key: "food",            label: "Food & Cooking" },
  { key: "art",             label: "Art & Craft" },
  { key: "photography",     label: "Photography" },
  { key: "fashion",         label: "Fashion & Style" },
  { key: "comedy",          label: "Comedy & Improv" },
  { key: "gaming",          label: "Gaming" },
  { key: "theatre",         label: "Theatre & Dance" },
  { key: "poetry",          label: "Poetry & Writing" },
  { key: "architecture",    label: "Architecture" },
  { key: "sports",          label: "Sports & Fitness" },
  { key: "tech",            label: "Tech & Code" },
  { key: "wellness",        label: "Wellness" },
  { key: "entrepreneurship",label: "Entrepreneurship" },
  { key: "travel",          label: "Travel & Culture" },
  { key: "language",        label: "Language Exchange" },
  { key: "parenting",       label: "Parenting" },
] as const;

type StCategory = "all" | typeof STOOP_CATEGORIES[number]["key"];

function clusterCategory(c: Cluster & { category?: string }): string {
  return c.category || "general";
}

/* Deterministic cover gradients — fallback when no cover photo is set */
const COVER_GRADS = [
  "linear-gradient(160deg, #1a0a08 0%, #7a241c 100%)",
  "linear-gradient(160deg, #0e1420 0%, #1a3a6a 100%)",
  "linear-gradient(160deg, #1a1400 0%, #6b4f12 100%)",
  "linear-gradient(160deg, #0a1a0a 0%, #1b4d2e 100%)",
  "linear-gradient(160deg, #140a1a 0%, #4a2068 100%)",
  "linear-gradient(160deg, #0e0e14 0%, #2c3a4a 100%)",
];
function coverGrad(id: number): string {
  return COVER_GRADS[id % COVER_GRADS.length];
}

async function fetchWithFallback(
  terms: string[],
  countryFallback: string,
  extraParams: Record<string, string>
): Promise<{ clusters: Cluster[]; winner: string | null; winnerType: "city" | "country" | null }> {
  for (const term of terms) {
    const p = new URLSearchParams({ ...extraParams, city: term });
    const res = await fetch(`/api/cluster/discover?${p}`);
    if (!res.ok) continue;
    const data = await res.json().catch(() => ({ clusters: [] }));
    const clusters: Cluster[] = data.clusters ?? [];
    if (clusters.length > 0) return { clusters, winner: term, winnerType: "city" };
  }
  if (countryFallback) {
    const p = new URLSearchParams({ ...extraParams, country: countryFallback });
    const res = await fetch(`/api/cluster/discover?${p}`);
    if (res.ok) {
      const data = await res.json().catch(() => ({ clusters: [] }));
      const clusters: Cluster[] = data.clusters ?? [];
      if (clusters.length > 0) return { clusters, winner: countryFallback, winnerType: "country" };
    }
  }
  return { clusters: [], winner: null, winnerType: null };
}

const PER_PAGE = 12;
const RAIL_PER_PAGE = 6;

interface Props {
  viewerCity?: string;
  viewerCountry?: string;
}

/* ─── Main component ─────────────────────────────────────────── */
export default function StoopBrowser({ viewerCity = "", viewerCountry = "" }: Props) {
  const router = useRouter();

  const [city, setCity] = useState<string | null>(null);

  /* Geolocation */
  const [geoCity, setGeoCity] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoLocHierarchy, setGeoLocHierarchy] = useState<string[]>([]);
  const resolvedLocRef = useRef<{ type: "city" | "country"; value: string } | null>(null);

  /* Category filter */
  const [category, setCategory] = useState<StCategory>("all");
  const [catSheetOpen, setCatSheetOpen] = useState(false);

  /* "Start a Stoop" wizard modal */
  const [showHostModal, setShowHostModal] = useState(false);
  const [wizStep, setWizStep] = useState(1);
  // Step 1 — country
  const [hostCountry, setHostCountry] = useState(viewerCountry || "");
  // Step 2 — venue
  const [hostVenueType, setHostVenueType] = useState("");
  const [hostNote, setHostNote] = useState("");
  // Step 3 — capacity
  const [hostCapacity, setHostCapacity] = useState(8);
  const [hostAccessible, setHostAccessible] = useState(false);
  // Step 4 — locality commitment
  const [hostLocalityConfirmed, setHostLocalityConfirmed] = useState(false);
  // Step 5 — address visibility
  const [hostAddressVisible, setHostAddressVisible] = useState("members_only");
  // Step 6 — details form
  const [hostStoopName, setHostStoopName] = useState("");
  const [hostStreet, setHostStreet] = useState("");
  const [hostCity, setHostCity] = useState(viewerCity || "");
  const [hostFormCountry, setHostFormCountry] = useState(viewerCountry || "");
  const [hostDay, setHostDay] = useState("saturday");
  const [hostTime, setHostTime] = useState("");
  const [hostLocationNote, setHostLocationNote] = useState("");
  const [hostSubmitting, setHostSubmitting] = useState(false);
  const [hostError, setHostError] = useState("");
  const [hostCreatedId, setHostCreatedId] = useState<number | null>(null);
  const [hostCreatedName, setHostCreatedName] = useState("");
  const [hostLinkCopied, setHostLinkCopied] = useState(false);
  const [hostLat, setHostLat] = useState<number | null>(null);
  const [hostLng, setHostLng] = useState<number | null>(null);

  function openWizard() {
    setWizStep(1);
    setHostCountry(viewerCountry || "");
    setHostVenueType(""); setHostNote("");
    setHostCapacity(8); setHostAccessible(false);
    setHostLocalityConfirmed(false);
    setHostAddressVisible("members_only");
    setHostStoopName(""); setHostStreet("");
    setHostCity(viewerCity || ""); setHostFormCountry(viewerCountry || "");
    setHostDay("saturday"); setHostTime(""); setHostLocationNote("");
    setHostError(""); setHostCreatedId(null); setHostCreatedName(""); setHostLinkCopied(false);
    setHostLat(null); setHostLng(null);
    setShowHostModal(true);
  }

  /* Inline detail panel */
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);

  /* Data */
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [myCluster, setMyCluster] = useState<Cluster | null>(null);
  const [myMembers, setMyMembers] = useState<ClusterMember[]>([]);
  const [myClusterCount, setMyClusterCount] = useState(0);
  const [nearYou, setNearYou] = useState<Cluster[]>([]);
  const [overflow, setOverflow] = useState<Cluster[]>([]);
  const [entries, setEntries] = useState<Cluster[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [joinError, setJoinError] = useState<{ id: number; message: string } | null>(null);

  /* Location prompt (when no city is known at all) */
  const [locCountry, setLocCountry] = useState("");
  const [locCity, setLocCity] = useState("");
  const [savingLoc, setSavingLoc] = useState(false);
  const [locError, setLocError] = useState("");
  const needsLocation = !viewerCity && !viewerCountry && !city && !geoCity;

  useEffect(() => onStoopFilters(({ city: c }) => setCity(c)), []);

  const primaryLocation = city || geoCity || viewerCity || viewerCountry;
  const locationLabel = city || geoCity || viewerCity || viewerCountry;

  /* ── Geolocation → reverse geocode via Nominatim ──────────── */
  function detectCity() {
    if (geoLoading) return;
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`,
            { headers: { Accept: "application/json" } }
          );
          const data = await res.json().catch(() => ({}));
          const addr = data?.address ?? {};
          const hierarchy = [
            addr.road || addr.pedestrian || addr.footway,
            addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district,
            addr.city || addr.town || addr.village,
            addr.county,
            addr.state,
            addr.country,
          ].filter(Boolean) as string[];
          if (hierarchy.length > 0) {
            setGeoCity(hierarchy[0]);
            setGeoLocHierarchy(hierarchy);
          } else {
            setGeoError("Couldn't pinpoint your location — try searching by city.");
          }
        } catch {
          setGeoError("Location lookup failed — try searching by city.");
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setGeoError("Location access denied — search by city instead.");
      },
      { timeout: 8000 }
    );
  }

  /* ── Save location to profile ─────────────────────────────── */
  async function saveLocation() {
    if (savingLoc) return;
    if (!locCountry.trim() && !locCity.trim()) {
      setLocError("Pick a country, or a city, so we know where to look.");
      return;
    }
    setLocError("");
    setSavingLoc(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ country_of_residence: locCountry.trim(), city: locCity.trim() }),
      });
      if (!res.ok) throw new Error();
      if (locCity.trim()) setCity(locCity.trim());
      else router.refresh();
    } catch {
      setLocError("Couldn't save that — try again.");
    } finally {
      setSavingLoc(false);
    }
  }

  /* ── Geocode address via Nominatim ──────────────────────────*/
  async function geocodeAddress() {
    const q = [hostStreet.trim(), hostCity.trim(), hostFormCountry.trim()].filter(Boolean).join(", ");
    if (!q) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&addressdetails=1`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json().catch(() => []);
      if (Array.isArray(data) && data[0]) {
        setHostLat(parseFloat(data[0].lat));
        setHostLng(parseFloat(data[0].lon));
      }
    } catch {
      /* non-fatal — stoop creates without coords */
    }
  }

  /* ── Wizard Stoop create ─────────────────────────────────────*/
  async function submitHost() {
    if (hostSubmitting || !hostStoopName.trim() || !hostCity.trim()) return;
    setHostSubmitting(true);
    setHostError("");
    /* Geocode before posting if we don't have coords yet */
    if (hostLat === null) await geocodeAddress();
    try {
      const payload: Record<string, unknown> = {
        name: hostStoopName.trim(),
        city: hostCity.trim(),
        street: hostStreet.trim(),
        country: hostFormCountry.trim() || hostCountry || viewerCountry || "",
        meeting_day: hostDay,
        meeting_time: hostTime.trim(),
        location_note: hostLocationNote.trim(),
        venue_type: hostVenueType || "other",
        host_note: hostNote.trim(),
        capacity: hostCapacity,
        realistic_capacity: hostCapacity,
        accessible: hostAccessible ? 1 : 0,
        address_visible: hostAddressVisible,
        locality_confirmed: hostLocalityConfirmed ? 1 : 0,
      };
      if (hostLat !== null) payload.lat = hostLat;
      if (hostLng !== null) payload.lng = hostLng;
      const res = await fetch("/api/cluster/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setHostError(data?.message || "Couldn't start that Stoop right now.");
        return;
      }
      setHostCreatedId(data.id ?? null);
      setHostCreatedName(hostStoopName.trim());
    } catch {
      setHostError("Couldn't start that Stoop right now.");
    } finally {
      setHostSubmitting(false);
    }
  }

  /* ── Membership ──────────────────────────────────────────── */
  const loadMyCluster = useCallback(async () => {
    try {
      const res = await fetch("/api/cluster/my-clusters", { cache: "no-store" });
      const data = res.ok ? await res.json() : { clusters: [] };
      const clusters: Cluster[] = data.clusters ?? [];
      const active = clusters.find((c) => c.status !== "archived") ?? null;
      setMyCluster(active);
      if (active) {
        const mRes = await fetch(`/api/cluster/${active.id}/members`, { cache: "no-store" });
        const mData = mRes.ok ? await mRes.json() : { members: [] };
        const members: ClusterMember[] = mData.members ?? [];
        setMyMembers(members.slice(0, 4));
        setMyClusterCount(members.length);
      } else {
        setMyMembers([]);
        setMyClusterCount(0);
      }
      return active;
    } catch {
      setMyCluster(null);
      setMyMembers([]);
      setMyClusterCount(0);
      return null;
    }
  }, []);

  useEffect(() => {
    setLoadingInitial(true);
    loadMyCluster().finally(() => setLoadingInitial(false));
  }, [loadMyCluster]);

  /* ── Near You rail ─────────────────────────────────────────── */
  useEffect(() => {
    if (loadingInitial || myCluster) { setNearYou([]); return; }
    if (!primaryLocation) { setNearYou([]); return; }
    let cancelled = false;
    const terms = city
      ? [city]
      : geoLocHierarchy.length > 0
      ? geoLocHierarchy
      : viewerCity
      ? [viewerCity]
      : [];
    fetchWithFallback(terms, viewerCountry, { per_page: String(RAIL_PER_PAGE) })
      .then(({ clusters }) => { if (!cancelled) setNearYou(clusters); })
      .catch(() => { if (!cancelled) setNearYou([]); });
    return () => { cancelled = true; };
  }, [loadingInitial, myCluster, city, geoCity, geoLocHierarchy, viewerCity, viewerCountry, primaryLocation]);

  /* ── Overflow rail ─────────────────────────────────────────── */
  useEffect(() => {
    if (loadingInitial || !myCluster) { setOverflow([]); return; }
    let cancelled = false;
    const clusterCity = myCluster.city;
    const terms = city
      ? [city]
      : geoLocHierarchy.length > 0
      ? geoLocHierarchy
      : (clusterCity || viewerCity)
      ? [clusterCity || viewerCity]
      : [];
    fetchWithFallback(terms, viewerCountry, { per_page: String(RAIL_PER_PAGE) })
      .then(({ clusters }) => {
        if (cancelled) return;
        setOverflow(clusters.filter((c: Cluster) => c.id !== myCluster!.id));
      })
      .catch(() => { if (!cancelled) setOverflow([]); });
    return () => { cancelled = true; };
  }, [loadingInitial, myCluster, city, geoCity, geoLocHierarchy, viewerCity, viewerCountry]);

  /* ── Explore grid ──────────────────────────────────────────── */
  const fetchPage = useCallback(async (off: number, replace: boolean) => {
    const baseParams: Record<string, string> = {
      per_page: String(PER_PAGE),
      page: String(Math.floor(off / PER_PAGE) + 1),
    };
    let clusters: Cluster[] = [];
    if (replace) {
      resolvedLocRef.current = null;
      const terms = city
        ? [city]
        : geoLocHierarchy.length > 0
        ? geoLocHierarchy
        : viewerCity
        ? [viewerCity]
        : [];
      const result = await fetchWithFallback(terms, viewerCountry, baseParams);
      clusters = result.clusters;
      if (result.winner && result.winnerType) {
        resolvedLocRef.current = { type: result.winnerType, value: result.winner };
      }
    } else {
      const p = new URLSearchParams(baseParams);
      if (resolvedLocRef.current) {
        p.set(resolvedLocRef.current.type, resolvedLocRef.current.value);
      } else if (city) {
        p.set("city", city);
      } else if (viewerCity) {
        p.set("city", viewerCity);
      } else if (viewerCountry) {
        p.set("country", viewerCountry);
      }
      const res = await fetch(`/api/cluster/discover?${p}`);
      const data = res.ok ? await res.json() : { clusters: [] };
      clusters = data.clusters ?? [];
    }
    setEntries((prev) => (replace ? clusters : [...prev, ...clusters]));
    setHasMore(clusters.length >= PER_PAGE);
    setOffset(off + clusters.length);
  }, [city, geoLocHierarchy, viewerCity, viewerCountry]);

  useEffect(() => {
    if (loadingInitial) return;
    fetchPage(0, true);
  }, [loadingInitial, fetchPage]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    await fetchPage(offset, false);
    setLoadingMore(false);
  }

  async function join(clusterId: number) {
    setJoiningId(clusterId);
    setJoinError(null);
    try {
      const res = await fetch(`/api/cluster/${clusterId}/join`, { method: "POST" });
      if (res.ok) {
        router.push(`/stoop/${clusterId}`);
        return;
      }
      const data = await res.json().catch(() => ({}));
      setJoinError({ id: clusterId, message: data?.message || "Could not join right now." });
    } catch {
      setJoinError({ id: clusterId, message: "Could not join right now." });
    }
    setJoiningId(null);
  }

  /* Category-filtered grid entries */
  const filteredEntries = category === "all"
    ? entries
    : entries.filter((c) => clusterCategory(c) === category);

  const displayCount = category === "all" ? entries.length : filteredEntries.length;
  const cityDisplay = city || geoCity || viewerCity || (viewerCountry || null);

  if (loadingInitial) {
    return <div className="stoop-loading">Loading Stoops…</div>;
  }

  return (
    <>
      {/* ── Hero banner ───────────────────────────────────────── */}
      <div className="stoop-hero">
        <div className="stoop-hero-content">
          <h2 className="stoop-hero-heading">Real-world cultural meetups, vinyl sessions &amp; neighbourhood stoops.</h2>
          <p className="stoop-hero-sub">
            Connect with creators, readers, and listeners in your city.
            Small groups, weekly rhythm, real culture.
          </p>
          <div className="stoop-hero-actions">
            <button
              type="button"
              className="stoop-hero-btn stoop-hero-btn--primary"
              onClick={openWizard}
            >
              + Start a Stoop
            </button>
            <div className="stoop-hero-geo-wrap">
              <button
                type="button"
                className="stoop-hero-btn stoop-hero-btn--ghost"
                onClick={detectCity}
                disabled={geoLoading}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 22s8-7.58 8-13A8 8 0 1 0 4 9c0 5.42 8 13 8 13Z"/><circle cx="12" cy="9" r="2.5"/>
                </svg>
                {geoLoading ? "Detecting…" : cityDisplay ? `Change City: ${cityDisplay}` : "Use current location"}
              </button>
              {geoError && <p className="stoop-geo-error">{geoError}</p>}
            </div>
          </div>
        </div>
        <div className="stoop-hero-art" aria-hidden="true" />
      </div>

      {/* ── Location prompt (no city on profile & geolocation declined) ── */}
      {needsLocation && !myCluster && (
        <div className="stoop-loc-prompt">
          <div className="stoop-loc-copy">
            <h3>Where are you?</h3>
            <p>
              Tell us your city and we&apos;ll show the Stoops forming near you.
              Only the area is ever shown to other members, never your address.
            </p>
          </div>
          <div className="stoop-loc-fields">
            <CountrySelect
              id="stoop-loc-country"
              value={locCountry}
              onChange={setLocCountry}
              inputClassName="stoop-loc-input"
              placeholder="Country"
            />
            <CitySelect
              id="stoop-loc-city"
              country={locCountry}
              value={locCity}
              onChange={setLocCity}
              inputClassName="stoop-loc-input"
            />
            <button type="button" className="stoop-loc-save" onClick={saveLocation} disabled={savingLoc}>
              {savingLoc ? "Saving…" : "Show me Stoops"}
            </button>
          </div>
          {locError && <p className="stoop-loc-error">{locError}</p>}
        </div>
      )}

      {/* ── Category filter button ────────────────────────────── */}
      <div className="stoop-cats-row">
        <button
          type="button"
          className={`stoop-cat-btn${category !== "all" ? " stoop-cat-btn--active" : ""}`}
          onClick={() => setCatSheetOpen(true)}
          aria-haspopup="dialog"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
            <path d="M1 3h12M3 7h8M5 11h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
          </svg>
          {category === "all"
            ? "All categories"
            : STOOP_CATEGORIES.find((c) => c.key === category)?.label ?? "Category"}
        </button>
        {displayCount > 0 && (
          <span className="stoop-cats-count">
            {displayCount} stoop{displayCount !== 1 ? "s" : ""}
            {cityDisplay ? ` near ${cityDisplay}` : ""}
          </span>
        )}
      </div>

      {/* ── Category bottom-sheet ─────────────────────────────── */}
      {catSheetOpen && (
        <>
          <div
            className="stoop-cat-overlay"
            onClick={() => setCatSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Filter by category"
            className="stoop-cat-sheet"
          >
            <div className="stoop-cat-sheet-handle" aria-hidden="true" />
            <div className="stoop-cat-sheet-header">
              <p className="stoop-cat-sheet-title">Filter by category</p>
              <button
                type="button"
                className="stoop-cat-sheet-close"
                onClick={() => setCatSheetOpen(false)}
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              </button>
            </div>
            <div className="stoop-cat-sheet-list">
              <button
                type="button"
                className={`stoop-cat-row${category === "all" ? " stoop-cat-row--active" : ""}`}
                onClick={() => { setCategory("all"); setCatSheetOpen(false); }}
              >
                <span className="stoop-cat-row-label">All categories</span>
                {category === "all" && (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 8l4 4 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
              {STOOP_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  className={`stoop-cat-row${category === cat.key ? " stoop-cat-row--active" : ""}`}
                  onClick={() => { setCategory(cat.key as StCategory); setCatSheetOpen(false); }}
                >
                  <span className="stoop-cat-row-label">{cat.label}</span>
                  {category === cat.key && (
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 8l4 4 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* ── Member's own Stoop card ───────────────────────────── */}
      {myCluster && (
        <div className="stoop-my-card">
          <p className="stoop-my-eyebrow">
            <span className="stoop-my-live" aria-hidden="true" />
            Your Stoop
          </p>
          <div className="stoop-my-body">
            <div>
              <Link href={`/stoop/${myCluster.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <h2 className="stoop-my-name">{myCluster.name}</h2>
                <p className="stoop-my-meta">
                  📍 {[myCluster.street, myCluster.city].filter(Boolean).join(", ") || "Location TBC"}
                  {" "}<span className="ys-meta-note">(exact address for members only)</span>
                </p>
                {myCluster.meetingDay && myCluster.meetingTime && (
                  <p className="stoop-my-meta">
                    🗓 Every <b>{capitalize(myCluster.meetingDay)}</b>, {myCluster.meetingTime}
                    {myCluster.venueType ? ` · ${VENUE_LABEL[myCluster.venueType] ?? myCluster.venueType}` : ""}
                  </p>
                )}
              </Link>
              {myMembers.length > 0 && (
                <div className="ys-members">
                  {myMembers.map((m) => (
                    <span key={m.id} className="ys-avatar" style={{ background: avatarColor(m.id) }} aria-hidden="true">
                      {m.name.charAt(0).toUpperCase()}
                    </span>
                  ))}
                  {myClusterCount > myMembers.length && (
                    <span className="ys-members-count">+ {myClusterCount - myMembers.length} more</span>
                  )}
                </div>
              )}
            </div>
            <div className="ys-actions">
              <Link href={`/stoop/${myCluster.id}`} className="ys-btn-ghost">View Stoop</Link>
              <Link href={`/cluster/${myCluster.id}?tab=checkin`} className="ys-btn-primary">Open Check-in QR →</Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Overflow rail (member's area, other Stoops) ──────── */}
      {myCluster && overflow.length > 0 && (
        <>
          <p className="stoop-sec-heading">More{locationLabel ? ` in ${locationLabel}` : ""}</p>
          <p className="stoop-sec-sub">Overflow welcome — join a second Stoop if yours is full on a given week.</p>
          <div className="stoop-rail">
            {overflow.map((c) => (
              <RailCard
                key={c.id}
                cluster={c}
                joining={joiningId === c.id}
                error={joinError?.id === c.id ? joinError.message : ""}
                onJoin={() => join(c.id)}
                overflow
              />
            ))}
          </div>
        </>
      )}

      {/* ── Near You rail (non-members with a known location) ─── */}
      {!myCluster && nearYou.length > 0 && (
        <>
          <p className="stoop-sec-heading">Near You{locationLabel ? ` · ${locationLabel}` : ""}</p>
          <div className="stoop-rail" style={{ marginBottom: 28 }}>
            {nearYou.map((c) => (
              <RailCard
                key={c.id}
                cluster={c}
                joining={joiningId === c.id}
                error={joinError?.id === c.id ? joinError.message : ""}
                onJoin={() => join(c.id)}
              />
            ))}
          </div>
        </>
      )}

      {/* ── Inline detail panel ──────────────────────────────── */}
      {selectedClusterId !== null ? (
        <StoopDetailPanel
          clusterId={selectedClusterId}
          onBack={() => setSelectedClusterId(null)}
        />
      ) : (
        <>
          {/* ── Main stoop grid ──────────────────────────────────── */}
          {filteredEntries.length === 0 && !myCluster ? (
            <div className="stoop-empty">
              <span className="stoop-empty-icon" aria-hidden="true">🚪</span>
              <h4>No Stoop near you yet.</h4>
              <p>Be the first to start one in your area — it takes about 5 minutes and Moveee handles the rest.</p>
              <button
                type="button"
                className="stoop-hero-btn stoop-hero-btn--primary"
                style={{ margin: "0 auto" }}
                onClick={openWizard}
              >
                Start a Stoop →
              </button>
            </div>
          ) : filteredEntries.length > 0 ? (
            <>
              <div className="stoop-grid">
                {filteredEntries.map((c) => (
                  <StoopCard
                    key={c.id}
                    cluster={c}
                    joining={joiningId === c.id}
                    error={joinError?.id === c.id ? joinError.message : ""}
                    onJoin={() => join(c.id)}
                    onSelect={() => setSelectedClusterId(c.id)}
                  />
                ))}
              </div>
              {category === "all" && (hasMore ? (
                <button type="button" className="stoop-load-more" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              ) : (
                <div className="stoop-count">Showing all {entries.length} Stoop{entries.length !== 1 ? "s" : ""}</div>
              ))}
            </>
          ) : null}
        </>
      )}

      {/* ── "Start a Stoop" wizard modal ─────────────────────── */}
      {showHostModal && (() => {
        const TOTAL_STEPS = 6;
        const progressPct = hostCreatedId ? 100 : ((wizStep - 1) / TOTAL_STEPS) * 100;

        const COUNTRY_OPTIONS = [
          { value: "United Kingdom", label: "🇬🇧 United Kingdom" },
          { value: "Nigeria", label: "🇳🇬 Nigeria" },
          { value: "United States", label: "🇺🇸 United States" },
          { value: "Canada", label: "🇨🇦 Canada" },
          { value: "Australia", label: "🇦🇺 Australia" },
          { value: "Ghana", label: "🇬🇭 Ghana" },
          { value: "South Africa", label: "🇿🇦 South Africa" },
        ];

        const VENUE_OPTIONS = [
          { value: "home", label: "Home", icon: "🏠", sub: "Living room, kitchen, yard" },
          { value: "cafe", label: "Café / Bar", icon: "☕", sub: "Booked or regular spot" },
          { value: "coworking", label: "Studio / Library", icon: "📚", sub: "Coworking, community space" },
          { value: "outdoor", label: "Outdoor", icon: "🌳", sub: "Park, roof, courtyard" },
        ];

        const ADDR_OPTIONS = [
          { value: "members_only", label: "Members only", sub: "Only people in your Stoop see it" },
          { value: "on_request", label: "On request", sub: "Members request it; you share privately" },
          { value: "area_only", label: "Area only", sub: "Show the neighbourhood, never the address" },
        ];

        const canAdvance = (() => {
          if (wizStep === 1) return hostCountry !== "";
          if (wizStep === 2) return hostVenueType !== "";
          if (wizStep === 4) return hostLocalityConfirmed;
          return true;
        })();

        const stepTitle = [
          "Where will you host?",
          "What kind of space?",
          "How many people?",
          "Committing to your area",
          "Address privacy",
          "Stoop details",
        ][wizStep - 1] ?? "Start a Stoop";

        return (
          <div
            className="stoop-modal-backdrop"
            onClick={(e) => { if (e.target === e.currentTarget) { setShowHostModal(false); } }}
          >
            <div className="stoop-modal-card" role="dialog" aria-modal="true" aria-label="Start a Stoop">
              {/* Header */}
              <div className="stoop-modal-header">
                {wizStep > 1 && !hostCreatedId ? (
                  <button type="button" className="stoop-wiz-back" onClick={() => setWizStep((s) => s - 1)} aria-label="Back">
                    ← Back
                  </button>
                ) : <span />}
                <h3 className="stoop-modal-title">{hostCreatedId ? "Stoop is live! 🎉" : stepTitle}</h3>
                <button type="button" className="stoop-modal-close" onClick={() => setShowHostModal(false)} aria-label="Close">✕</button>
              </div>

              {/* Progress bar */}
              <div className="stoop-wiz-progress">
                <div className="stoop-wiz-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>

              <div className="stoop-modal-body">
                {/* ── Success screen ── */}
                {hostCreatedId ? (
                  <div className="stoop-wiz-success">
                    <p className="stoop-wiz-success-name">{hostCreatedName}</p>
                    <p className="stoop-wiz-success-sub">
                      Your Stoop is live. Share the invite link with people nearby and they can request to join.
                    </p>
                    <button
                      type="button"
                      className="stoop-wiz-copy-btn"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/stoop/${hostCreatedId}`).catch(() => {});
                        setHostLinkCopied(true);
                        setTimeout(() => setHostLinkCopied(false), 2500);
                      }}
                    >
                      {hostLinkCopied ? "✓ Copied!" : "Copy invite link"}
                    </button>
                    <button
                      type="button"
                      className="stoop-modal-submit"
                      onClick={() => { setShowHostModal(false); router.push(`/cluster/${hostCreatedId}`); }}
                    >
                      Go to my Stoop →
                    </button>
                  </div>
                ) : wizStep === 1 ? (
                  /* Step 1 — Country */
                  <>
                    <p className="stoop-wiz-sub">We&apos;ll show your Stoop to people in the right area.</p>
                    <div className="stoop-wiz-country-list">
                      {COUNTRY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`stoop-wiz-country-chip${hostCountry === opt.value ? " stoop-wiz-country-chip--active" : ""}`}
                          onClick={() => setHostCountry(opt.value)}
                        >
                          {opt.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`stoop-wiz-country-chip${!COUNTRY_OPTIONS.find((o) => o.value === hostCountry) && hostCountry !== "" ? " stoop-wiz-country-chip--active" : ""}`}
                        onClick={() => setHostCountry("Other")}
                      >
                        🌍 Somewhere else
                      </button>
                    </div>
                  </>
                ) : wizStep === 2 ? (
                  /* Step 2 — Venue type */
                  <>
                    <p className="stoop-wiz-sub">Stoops can happen anywhere — what fits your space?</p>
                    <div className="stoop-wiz-venue-grid">
                      {VENUE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`stoop-wiz-venue-chip${hostVenueType === opt.value ? " stoop-wiz-venue-chip--active" : ""}`}
                          onClick={() => setHostVenueType(opt.value)}
                        >
                          <span className="stoop-wiz-venue-icon">{opt.icon}</span>
                          <span className="stoop-wiz-venue-name">{opt.label}</span>
                          <span className="stoop-wiz-venue-sub">{opt.sub}</span>
                        </button>
                      ))}
                    </div>
                    <label className="stoop-modal-label" htmlFor="wiz-host-note" style={{ marginTop: "1.2rem" }}>
                      Host note <span style={{ color: "var(--mute)", fontWeight: 400 }}>(optional)</span>
                    </label>
                    <textarea
                      id="wiz-host-note"
                      className="stoop-modal-input stoop-modal-textarea"
                      rows={2}
                      placeholder="e.g. We rotate between homes. Vinyl sessions, bring a record."
                      value={hostNote}
                      onChange={(e) => setHostNote(e.target.value)}
                    />
                  </>
                ) : wizStep === 3 ? (
                  /* Step 3 — Capacity & accessibility */
                  <>
                    <p className="stoop-wiz-sub">Set a comfortable size. You can change this anytime.</p>
                    <div className="stoop-wiz-cap-row">
                      <button
                        type="button"
                        className="stoop-wiz-cap-btn"
                        onClick={() => setHostCapacity((n) => Math.max(2, n - 1))}
                        disabled={hostCapacity <= 2}
                      >−</button>
                      <span className="stoop-wiz-cap-value">{hostCapacity}</span>
                      <button
                        type="button"
                        className="stoop-wiz-cap-btn"
                        onClick={() => setHostCapacity((n) => Math.min(30, n + 1))}
                        disabled={hostCapacity >= 30}
                      >+</button>
                    </div>
                    <p className="stoop-wiz-cap-hint">members · max 30</p>
                    <label className="stoop-wiz-accessible-row">
                      <input
                        type="checkbox"
                        checked={hostAccessible}
                        onChange={(e) => setHostAccessible(e.target.checked)}
                      />
                      <span>
                        <strong>Accessible venue</strong>
                        <span style={{ display: "block", color: "var(--mute)", fontSize: "0.78rem" }}>
                          Step-free access, lift, or ground level
                        </span>
                      </span>
                    </label>
                  </>
                ) : wizStep === 4 ? (
                  /* Step 4 — Locality commitment */
                  <>
                    <p className="stoop-wiz-sub">
                      Stoops are neighbourhood gatherings — the same crew, same area, same rhythm.
                      We ask hosts to commit to showing up for at least a month.
                    </p>
                    <div className="stoop-wiz-context-note">
                      <strong>Why this matters:</strong> When people join a Stoop they're signing up to a recurring local thing, not a one-off event.
                      Hosts who move or go quiet disrupt the whole group.
                    </div>
                    <label className="stoop-wiz-accessible-row">
                      <input
                        type="checkbox"
                        checked={hostLocalityConfirmed}
                        onChange={(e) => setHostLocalityConfirmed(e.target.checked)}
                      />
                      <span>
                        <strong>I&apos;m local to this area and I commit to hosting at least monthly</strong>
                      </span>
                    </label>
                  </>
                ) : wizStep === 5 ? (
                  /* Step 5 — Address visibility */
                  <>
                    <p className="stoop-wiz-sub">Who can see your exact address? You can change this later.</p>
                    <div className="stoop-wiz-addr-options">
                      {ADDR_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className={`stoop-wiz-addr-option${hostAddressVisible === opt.value ? " stoop-wiz-addr-option--active" : ""}`}
                          onClick={() => setHostAddressVisible(opt.value)}
                        >
                          <span className="stoop-wiz-addr-label">{opt.label}</span>
                          <span className="stoop-wiz-addr-sub">{opt.sub}</span>
                        </button>
                      ))}
                    </div>
                    {/* Recap */}
                    <div className="stoop-wiz-summary">
                      <p><strong>Location:</strong> {hostCountry}</p>
                      <p><strong>Venue:</strong> {VENUE_OPTIONS.find((v) => v.value === hostVenueType)?.label ?? hostVenueType}</p>
                      <p><strong>Size:</strong> up to {hostCapacity} members{hostAccessible ? " · accessible" : ""}</p>
                    </div>
                  </>
                ) : wizStep === 6 ? (
                  /* Step 6 — Full details */
                  <>
                    <p className="stoop-wiz-sub">Last step — give your Stoop a name and a meeting time.</p>
                    <label className="stoop-modal-label" htmlFor="wiz-name">Stoop name <span className="stoop-wiz-required">*</span></label>
                    <input
                      id="wiz-name"
                      type="text"
                      className="stoop-modal-input"
                      placeholder="e.g. Allen Avenue Stoop"
                      value={hostStoopName}
                      onChange={(e) => setHostStoopName(e.target.value)}
                    />

                    <label className="stoop-modal-label" htmlFor="wiz-street">Street address <span className="stoop-wiz-required">*</span></label>
                    <StoopPlacesInput
                      value={hostStreet}
                      onChange={(val) => { setHostStreet(val); setHostLat(null); setHostLng(null); }}
                      onPlaceSelect={(place) => {
                        setHostStreet(place.street);
                        if (place.city) setHostCity(place.city);
                        if (place.country) setHostFormCountry(place.country);
                        if (place.lat !== null) setHostLat(place.lat);
                        if (place.lng !== null) setHostLng(place.lng);
                      }}
                      onBlur={geocodeAddress}
                      className="stoop-modal-input"
                      placeholder="Search for a street or venue…"
                    />
                    <p className="stoop-wiz-geo-note">Exact address is only shown to members per your privacy setting.</p>

                    <div className="stoop-modal-row">
                      <div>
                        <label className="stoop-modal-label" htmlFor="wiz-city">City <span className="stoop-wiz-required">*</span></label>
                        <input
                          id="wiz-city"
                          type="text"
                          className="stoop-modal-input"
                          placeholder="e.g. London"
                          value={hostCity}
                          onChange={(e) => { setHostCity(e.target.value); setHostLat(null); setHostLng(null); }}
                        />
                      </div>
                      <div>
                        <label className="stoop-modal-label" htmlFor="wiz-country">Country <span className="stoop-wiz-required">*</span></label>
                        <input
                          id="wiz-country"
                          type="text"
                          className="stoop-modal-input"
                          placeholder="Country"
                          value={hostFormCountry}
                          onChange={(e) => { setHostFormCountry(e.target.value); setHostLat(null); setHostLng(null); }}
                        />
                      </div>
                    </div>

                    <div className="stoop-modal-row">
                      <div>
                        <label className="stoop-modal-label" htmlFor="wiz-day">Meeting day <span className="stoop-wiz-required">*</span></label>
                        <select id="wiz-day" className="stoop-modal-input" value={hostDay} onChange={(e) => setHostDay(e.target.value)}>
                          {["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map((d) => (
                            <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="stoop-modal-label" htmlFor="wiz-time">Time <span className="stoop-wiz-required">*</span></label>
                        <input
                          id="wiz-time"
                          type="text"
                          className="stoop-modal-input"
                          placeholder="e.g. 6:30pm"
                          value={hostTime}
                          onChange={(e) => setHostTime(e.target.value)}
                        />
                      </div>
                    </div>

                    <label className="stoop-modal-label" htmlFor="wiz-arrival">Arrival note <span style={{ color: "var(--mute)", fontWeight: 400 }}>(optional)</span></label>
                    <textarea
                      id="wiz-arrival"
                      className="stoop-modal-input stoop-modal-textarea"
                      rows={2}
                      placeholder="e.g. Ring the bell on the left. Park on the side street."
                      value={hostLocationNote}
                      onChange={(e) => setHostLocationNote(e.target.value)}
                    />

                    {hostLat !== null && (
                      <p className="stoop-wiz-geo-confirmed">✓ Address verified — proximity matching enabled</p>
                    )}
                    {hostError && <p className="stoop-detail-error">{hostError}</p>}
                  </>
                ) : null}

                {/* Navigation row */}
                {!hostCreatedId && (
                  <div className="stoop-wiz-nav">
                    {wizStep < 6 ? (
                      <button
                        type="button"
                        className="stoop-wiz-nav-next"
                        disabled={!canAdvance}
                        onClick={() => setWizStep((s) => s + 1)}
                      >
                        {wizStep === 5 ? "Add details →" : "Continue →"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="stoop-modal-submit"
                        disabled={hostSubmitting || !hostStoopName.trim() || !hostStreet.trim() || !hostCity.trim() || !hostFormCountry.trim() || !hostTime.trim()}
                        onClick={submitHost}
                      >
                        {hostSubmitting ? "Starting…" : "Publish Stoop →"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}

/* ─── RailCard (compact horizontal card, unchanged logic) ─────── */
function RailCard({
  cluster, joining, error, onJoin, overflow,
}: {
  cluster: Cluster; joining: boolean; error?: string; onJoin: () => void; overflow?: boolean;
}) {
  const badge = capacityBadge(cluster.memberCount, cluster.capacity);
  return (
    <div className="stoop-rail-card">
      <span className={`stoop-rail-badge${badge.tone === "filling" ? " stoop-rail-badge--filling" : ""}`}>
        {badge.label}
      </span>
      {cluster.meetingDay && cluster.meetingTime && (
        <p className="stoop-rail-day">{capitalize(cluster.meetingDay)}s · {cluster.meetingTime}</p>
      )}
      <h3 className="stoop-rail-name">{cluster.name}</h3>
      <p className="stoop-rail-loc">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-7.58 8-13A8 8 0 1 0 4 9c0 5.42 8 13 8 13Z"/><circle cx="12" cy="9" r="2.5"/>
        </svg>
        {cluster.city || "Area not set"}
      </p>
      <div className="stoop-cap-wrap">
        <div className="stoop-cap-track">
          <div
            className="stoop-cap-fill"
            style={{ width: `${cluster.capacity > 0 ? Math.min(100, (cluster.memberCount / cluster.capacity) * 100) : 20}%` }}
          />
        </div>
        <span className="stoop-cap-label">
          {cluster.memberCount}{cluster.capacity > 0 ? ` / ${cluster.capacity}` : ""} members
        </span>
      </div>
      {error && <p className="stoop-detail-error" style={{ marginBottom: 8 }}>{error}</p>}
      <button
        type="button"
        className="stoop-rail-join"
        onClick={onJoin}
        disabled={joining || badge.tone === "full"}
      >
        {joining ? "Joining…" : badge.tone === "full" ? "Full" : overflow ? "Join as Overflow →" : "Join Stoop →"}
      </button>
    </div>
  );
}

/* ─── StoopCard — cover-photo card (replaces GridCard) ─────────── */
function StoopCard({
  cluster, joining, error, onJoin, onSelect,
}: {
  cluster: Cluster; joining: boolean; error?: string; onJoin: () => void; onSelect: () => void;
}) {
  const badge = capacityBadge(cluster.memberCount, cluster.capacity);
  const dateBadge = cluster.meetingDay
    ? `${capitalize(cluster.meetingDay)}s${cluster.meetingTime ? ` · ${cluster.meetingTime}` : ""}`
    : "";

  return (
    <div className="stoop-card" onClick={onSelect} style={{ cursor: "pointer" }}>
      {/* Cover photo — real image if set, gradient fallback otherwise */}
      <div className="stoop-card-cover" style={{
        background: cluster.coverImageUrl
          ? `url(${cluster.coverImageUrl}) center/cover no-repeat`
          : coverGrad(cluster.id),
      }}>
        {dateBadge && <span className="stoop-card-date-badge">{dateBadge}</span>}
        <div className="stoop-card-cover-dots" aria-hidden="true" />
      </div>

      {/* Card body */}
      <div className="stoop-card-body">
        {cluster.hostName && (
          <div className="stoop-card-host">
            <span
              className="stoop-card-host-av"
              style={cluster.avatarUrl ? { background: "transparent", overflow: "hidden", padding: 0 } : { background: avatarColor(cluster.hostId || cluster.id) }}
            >
              {cluster.avatarUrl
                ? <img src={cluster.avatarUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                : cluster.hostName.charAt(0).toUpperCase()}
            </span>
            <span className="stoop-card-host-label">Host: {cluster.hostName.split(" ")[0]}</span>
          </div>
        )}

        <h4 className="stoop-card-name">{cluster.name}</h4>

        {cluster.venueType && (
          <p className="stoop-card-venue">{VENUE_LABEL[cluster.venueType] ?? cluster.venueType}</p>
        )}

        <div className="stoop-card-footer">
          <span className="stoop-card-loc">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 22s8-7.58 8-13A8 8 0 1 0 4 9c0 5.42 8 13 8 13Z"/><circle cx="12" cy="9" r="2.5"/>
            </svg>
            {cluster.city || "Location TBC"}
          </span>
          <div>
            {error && <p className="stoop-detail-error" style={{ marginBottom: 4 }}>{error}</p>}
            <button
              type="button"
              className={`stoop-card-rsvp${badge.tone === "full" ? " stoop-card-rsvp--full" : ""}`}
              onClick={(e) => { e.stopPropagation(); onJoin(); }}
              disabled={joining || badge.tone === "full"}
            >
              {joining
                ? "Joining…"
                : badge.tone === "full"
                ? "Full"
                : `RSVP (${cluster.memberCount})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
