"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Star, PenLine, Palette, BarChart2, MessageSquare, Map, CalendarDays, Film, BookOpen, Music2, MapPin, type LucideIcon } from "lucide-react";
import { useSession } from "next-auth/react";
import { isProfileComplete } from "@/lib/profileComplete";
import { renderMessageWithUpgradeLink } from "@/lib/linkifyUpgrade";
import DirectorySearch from "@/components/composer/DirectorySearch";
import MultiRating from "../composer/MultiRating";
import type { FeedItem } from "@/lib/unified-feed";

export type ComposerTab = "update" | "review" | "art" | "poll" | "quote" | "itinerary" | "event";

type GalleryImage = {
  id: string;
  localUrl: string;   // blob URL — shown immediately as preview
  serverUrl?: string; // set after upload completes
  uploading: boolean;
  uploadError?: string;
};
type ReviewSubtype = "place" | "food" | "music" | "book" | "film"; // food hidden from UI but kept in type for existing posts

const REVIEW_TEMPLATE: Record<ReviewSubtype, string> = {
  place: "hidden-gem",
  food: "food-review",
  music: "music-review",
  book: "book-review",
  film: "film-review",
};


// ── Progressive composer types ────────────────────────────────────────────
export type ComposerEntryType = "film" | "book" | "music" | "place" | "game" | "art";
type ComposerIntent    = "discuss" | "review" | "quote";

const ENTRY_TYPE_CONFIG: Record<ComposerEntryType, {
  label: string;
  typeFilter: string;
  externalSource?: "google_books" | "spotify" | "tmdb" | "google_places";
  aboutFieldLabel?: string;
  reviewTemplate: string;
  searchPlaceholder: string;
}> = {
  film:  { label: "Film",  typeFilter: "film",  externalSource: "tmdb",          aboutFieldLabel: "Director",           reviewTemplate: "film-review",  searchPlaceholder: "Film title…"              },
  book:  { label: "Book",  typeFilter: "book",  externalSource: "google_books",  aboutFieldLabel: "Author",             reviewTemplate: "book-review",  searchPlaceholder: "Book title…"              },
  music: { label: "Music", typeFilter: "album", externalSource: "spotify",       aboutFieldLabel: "Artist",             reviewTemplate: "music-review", searchPlaceholder: "Song, single or album…"   },
  place: { label: "Place", typeFilter: "place", externalSource: "google_places", aboutFieldLabel: undefined,            reviewTemplate: "hidden-gem",   searchPlaceholder: "Place, restaurant or venue…" },
  game:  { label: "Game",  typeFilter: "game",  externalSource: undefined,       aboutFieldLabel: "Studio / Developer", reviewTemplate: "game-review",  searchPlaceholder: "Game title…"              },
  art:   { label: "Art",   typeFilter: "art",   externalSource: undefined,       aboutFieldLabel: "Artist",             reviewTemplate: "art-review",   searchPlaceholder: "Artwork or exhibition…"   },
};

const COMPOSER_ENTRY_TYPES: ComposerEntryType[] = ["film", "book", "music", "place", "game", "art"];
const ENTRY_TYPE_EMOJI: Record<ComposerEntryType, string> = {
  film: "🎬", book: "📖", music: "🎵", place: "📍", game: "🎮", art: "🎨",
};
const ENTRY_TYPE_ICON: Record<ComposerEntryType, LucideIcon> = {
  film: Film, book: BookOpen, music: Music2, place: MapPin,
  game: Film, art: Palette,
};
// ──────────────────────────────────────────────────────────────────────────

const CATEGORIES = ["Music", "Fashion", "Art", "Film", "Food", "Sport", "Travel", "Ideas", "Literature", "Design", "Tech"];

const QUOTE_TYPES = ["Public Figure", "Literature", "Film", "Speech", "Lyrics"];
const QUOTE_SOURCE_TYPES: Record<string, { type: string; label: string; about: string; external?: "google_books" | "spotify" | "tmdb" }> = {
  Literature: { type: "book", label: "Which book?", about: "Author", external: "google_books" },
  Film: { type: "film", label: "Which film?", about: "Director", external: "tmdb" },
  Lyrics: { type: "album", label: "Which song or album?", about: "Artist", external: "spotify" },
};

const EVENT_CATEGORIES = ["Art", "Music", "Fashion", "Food", "Film", "Literature", "Sport", "Design", "Tech", "Talk", "Workshop", "Community"];

// Splits/rejoins the single datetime-local value (YYYY-MM-DDTHH:mm) the Event
// form stores and submits — kept as one combined string so the payload shape
// (event_date/event_end_date) never changes — into separate date+time inputs.
// A single datetime-local input renders as one wide field that, on a narrow
// modal, fills the entire row; two side-by-side inputs read as a compact pair.
function splitDT(v: string): [string, string] {
  const [d = "", t = ""] = v.split("T");
  return [d, t];
}
function joinDT(datePart: string, timePart: string): string {
  if (!datePart && !timePart) return "";
  return `${datePart}T${timePart || "00:00"}`;
}
const SHOWCASE_MEDIUMS = ["Photography", "Film", "Digital Art", "Illustration", "Music", "Writing", "Mixed Media"];
const ITINERARY_BUDGETS = ["£", "££", "£££", "££££"];
const ITINERARY_DURATIONS = ["Day trip", "Weekend", "3–4 days", "1 week", "2 weeks", "1 month+"];
const PRICE_RANGES = ["£", "££", "£££", "££££"];
const BOOK_STATUSES = ["Want to Read", "Reading", "Finished"];
const POLL_DURATIONS = [{ label: "1 day", value: "1" }, { label: "3 days", value: "3" }, { label: "7 days", value: "7" }];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Music:      ["music", "album", "song", "track", "beat", "rapper", "singer", "concert", "gig", "playlist", "spotify", "soundcloud", "lyrics", "band", "vinyl", "mixtape", "afrobeats", "amapiano", "drill", "hook", "verse", "chorus", "bpm", "dj", "producer"],
  Fashion:    ["fashion", "style", "outfit", "clothes", "clothing", "dress", "designer", "sneaker", "shoe", "vintage", "thrift", "streetwear", "wardrobe", "runway", "catwalk", "couture", "lookbook", "collection", "latex", "gown", "blazer", "heels", "boots", "model", "supermodel", "vogue", "editorial", "campaign", "womenswear", "menswear", "ss25", "ss26", "fw25", "fw26", "aw25", "aw26", "saint laurent", "gucci", "prada", "chanel", "louis vuitton", "balenciaga", "valentino", "versace", "fendi", "dior", "givenchy", "burberry", "hermes", "hermès", "jacquemus", "bottega", "loewe", "zara", "h&m", "victoria's secret", "vs angel", "angel"],
  Art:        ["artwork", "gallery", "painting", "drawing", "illustration", "sketch", "mural", "exhibit", "canvas", "sculpture", "aesthetic", "ceramics", "photography"],
  Film:       ["film", "movie", "cinema", "director", "actor", "actress", "scene", "documentary", "series", "episode", "netflix", "sequel", "trailer", "tv show", "hbo", "amazon prime", "box office", "screenplay"],
  Food:       ["food", "eat", "restaurant", "meal", "dish", "recipe", "cook", "taste", "flavor", "drink", "cafe", "bar", "brunch", "dinner", "lunch", "breakfast", "jollof", "suya", "chef", "menu", "cuisine", "snack", "bake", "coffee", "cocktail"],
  Sport:      ["sport", "football", "soccer", "basketball", "tennis", "cricket", "running", "gym", "fitness", "match", "league", "tournament", "athlete", "premier league", "nba", "nfl", "champions league", "transfer", "goal", "referee"],
  Travel:     ["travel", "trip", "visit", "destination", "hotel", "flight", "abroad", "explore", "vacation", "holiday", "road trip", "itinerary", "airport", "passport", "backpack", "beach", "safari", "cruise", "hostel", "airbnb"],
  Ideas:      ["opinion", "perspective", "debate", "discuss", "theory", "philosophy", "curious", "reflection", "wonder", "think about", "hot take", "unpopular opinion", "controversial", "question", "answer"],
  Literature: ["book", "novel", "author", "poetry", "poem", "prose", "fiction", "nonfiction", "writing", "chapter", "narrative", "literature", "bookclub", "reading list", "short story", "essay", "publish", "manuscript"],
  Design:     ["typography", "layout", "interior", "logo", "graphic", "branding", "ui design", "ux design", "product design", "motion design", "figma", "adobe", "mockup", "wireframe", "prototype"],
  Tech:       ["technology", "software", "startup", "digital", "developer", "crypto", "algorithm", "programming", "artificial intelligence", "machine learning", "blockchain", "saas", "open source", "github", "python", "javascript", "chatgpt", "openai", "cloud computing", "cybersecurity"],
};

// Escape special regex characters in a keyword string
function escapeRe(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function inferCategories(text: string): string[] {
  if (!text.trim()) return [];
  const lower = text.toLowerCase();
  // Extract #hashtags that match known category names
  const hashtagCats: string[] = [];
  const hpat = /#(\w+)/g;
  let hm: RegExpExecArray | null;
  while ((hm = hpat.exec(lower)) !== null) {
    const found = CATEGORIES.find(c => c.toLowerCase() === hm![1]);
    if (found && !hashtagCats.includes(found)) hashtagCats.push(found);
  }
  // Keyword scoring
  const scored: { cat: string; score: number }[] = [];
  for (const [cat, kws] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = kws.filter(kw => new RegExp(`\\b${escapeRe(kw)}\\b`).test(lower)).length;
    if (score > 0) scored.push({ cat, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const result = [...hashtagCats];
  for (const { cat } of scored) {
    if (!result.includes(cat)) result.push(cat);
  }
  return result.slice(0, 3);
}

const TABS: { key: ComposerTab; label: string; Icon: LucideIcon }[] = [
  { key: "review",    label: "Log",       Icon: Star         },
  { key: "update",    label: "Update",    Icon: PenLine      },
  { key: "art",       label: "Project",   Icon: Palette      },
  { key: "poll",      label: "Poll",      Icon: BarChart2    },
  { key: "quote",     label: "Quote",     Icon: MessageSquare },
  { key: "itinerary", label: "Itinerary", Icon: Map          },
  { key: "event",     label: "Event",     Icon: CalendarDays },
];

interface Stop {
  id: string;
  name: string;
  location: string;
  note: string;
  image_url: string;
  image_uploading?: boolean;
}

export interface InitialQuote {
  authorEntry?: { id: number; title: string };
  sourceEntry?: { id: number; title: string };
  quoteType?: string;
  /** Pre-populate the "Who said it?" search field with this name (primary
   * artist/author) so the user sees relevant directory matches immediately.
   * Only used when authorEntry is not provided (i.e. source-type entries). */
  authorName?: string;
}

export interface InitialReview {
  subtype: ReviewSubtype;
  entry: { id: number; title: string; slug?: string; thumbnail?: string | null; city?: string; about?: string };
}

export interface InitialEntry {
  entryType: ComposerEntryType;
  entry: { id: number; title: string; slug?: string; thumbnail?: string | null; city?: string; about?: string; previewUrl?: string | null };
}

function templateTypeToTab(t?: string): ComposerTab {
  if (t === "event") return "event";
  if (t === "project") return "art";
  if (t === "itinerary") return "itinerary";
  if (t === "poll") return "poll";
  if (t === "quote") return "quote";
  if (t === "book-review" || t === "music-review" || t === "film-review" || t === "food-review" || t === "hidden-gem") return "review";
  return "update";
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialTab?: ComposerTab;
  hubId?: number;
  initialQuote?: InitialQuote;
  initialReview?: InitialReview;
  /** Pre-load the progressive composer with an entity — skips steps 1 & 2,
   * opens at intent selection (Discuss / Review / Quote it). */
  initialEntry?: InitialEntry;
  /** When set, opens the modal in edit mode pre-filled with this post's data. */
  editItem?: FeedItem;
  /** Hide the type-switcher tab rail — use when the caller already chose the
   * type via an external launcher (e.g. the Quick-Compose pill row). */
  hideTabs?: boolean;
}

function averageRating(vals: Record<string, number>): number {
  const nums = Object.values(vals).filter(v => v > 0);
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function StarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="cm-stars" role="group" aria-label="Star rating">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          className={`cm-star${n <= (hovered || value) ? " cm-star--active" : ""}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          aria-label={`${n} star${n !== 1 ? "s" : ""}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function MultiImageUpload({ gallery, onUpload, onRemove, max = 10 }: {
  gallery: GalleryImage[]; onUpload: (f: File) => void; onRemove: (id: string) => void; max?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="cm-gallery-grid">
      {gallery.map((img) => (
        <div key={img.id} className="cm-gallery-thumb">
          <img src={img.localUrl} alt="Upload preview" />
          {img.uploading && (
            <div className="cm-gallery-uploading">
              <div className="cm-gallery-spinner" />
            </div>
          )}
          {img.uploadError && !img.uploading && (
            <div className="cm-gallery-error-overlay" title={img.uploadError}>⚠</div>
          )}
          {!img.uploading && (
            <button type="button" className="cm-gallery-remove" onClick={() => onRemove(img.id)} aria-label="Remove photo">✕</button>
          )}
        </div>
      ))}
      {gallery.length < max && (
        <button
          type="button"
          className="cm-gallery-add"
          onClick={() => inputRef.current?.click()}
          aria-label="Add photo"
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: "none" }}
            onChange={e => {
              if (e.target.files?.length) {
                const remaining = max - gallery.length;
                Array.from(e.target.files).slice(0, remaining).forEach(f => onUpload(f));
                e.target.value = "";
              }
            }}
          />
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          <span className="cm-gallery-add-label">{gallery.length === 0 ? "Add photos" : "Add more"}</span>
        </button>
      )}
    </div>
  );
}

export default function ComposerModal({ open, onClose, onSuccess, initialTab = "review", hubId, initialQuote, initialReview, initialEntry, editItem, hideTabs }: Props) {
  const { data: session } = useSession();
  const [activeTab, setActiveTab] = useState<ComposerTab>(initialTab);
  useEffect(() => { if (open) setActiveTab(initialTab); }, [open, initialTab]);

  // Update
  const [updContent, setUpdContent] = useState("");

  // Review
  const [revSubtype, setRevSubtype] = useState<ReviewSubtype>("film");
  const [revTitle, setRevTitle]     = useState("");
  const [revEntry, setRevEntry]     = useState<any>(null);
  const [revRating, setRevRating]   = useState(5);
  const [revContent, setRevContent] = useState("");

  // Art
  const [artTitle, setArtTitle]     = useState("");
  const [artContent, setArtContent] = useState("");

  // Poll
  const [pollQ, setPollQ]           = useState("");
  const [pollOpts, setPollOpts]     = useState(["", ""]);

  // Quote
  const [qText, setQText]           = useState("");
  const [qAuthorEntry, setQAuthorEntry] = useState<any>(null);
  const [qAuthorInitialQuery, setQAuthorInitialQuery] = useState<string | undefined>();
  const [qSource, setQSource]       = useState("");
  const [qSourceEntry, setQSourceEntry] = useState<any>(null);
  const [qType, setQType]           = useState("");
  const [qReflection, setQReflection] = useState("");

  // Itinerary
  const [iTitle, setITitle]         = useState("");
  const [iOverview, setIOverview]   = useState("");
  const [stops, setStops]           = useState<Stop[]>([
    { id: "a", name: "", location: "", note: "", image_url: "" },
    { id: "b", name: "", location: "", note: "", image_url: "" },
  ]);

  // Event
  const [evTitle, setEvTitle]       = useState("");
  const [evDate, setEvDate]         = useState("");
  const [evEndDate, setEvEndDate]   = useState("");
  const [evVenue, setEvVenue]       = useState("");
  const [evCity, setEvCity]         = useState("");
  const [evDesc, setEvDesc]         = useState("");
  const [evAdmission, setEvAdmission] = useState("");
  const [evCurrency, setEvCurrency] = useState("NGN");
  const [evTicketUrl, setEvTicketUrl] = useState("");
  const [evAddress, setEvAddress] = useState("");
  const [evCategory, setEvCategory] = useState("");
  const [evOrganiser, setEvOrganiser] = useState<any>(null);
  const [evRsvpEnabled, setEvRsvpEnabled] = useState(false);
  const [evCapacity, setEvCapacity] = useState("");
  const [evRsvpPrice, setEvRsvpPrice] = useState("");

  // Poll additions
  const [pollDuration, setPollDuration] = useState("3");
  const [pollDescription, setPollDescription] = useState("");

  // Itinerary additions
  const [iCity, setICity] = useState("");
  const [iDurationPick, setIDurationPick] = useState("");
  const [iBudget, setIBudget] = useState("");
  const [iBestTime, setIBestTime] = useState("");

  // Art additions
  const [showcaseMedium, setShowcaseMedium] = useState("");

  // Book review additions
  const [bookStatus, setBookStatus] = useState("");
  const [bookRatings, setBookRatings] = useState<Record<string, number>>({ writing: 0, story: 0, characters: 0, pacing: 0 });
  const [bookProgressPages, setBookProgressPages] = useState("");
  const [bookProgressTotal, setBookProgressTotal] = useState("");
  const [bookReadingPace, setBookReadingPace] = useState("");
  const [bookReadingMood, setBookReadingMood] = useState("");

  // Music review additions
  const [musicShelfStatus, setMusicShelfStatus] = useState("");
  const [musicRatings, setMusicRatings] = useState<Record<string, number>>({ production: 0, lyrics: 0, replay: 0, vibe: 0 });

  // Film review additions
  const [filmShelfStatus, setFilmShelfStatus] = useState("");
  const [filmRatings, setFilmRatings] = useState<Record<string, number>>({ story: 0, acting: 0, visuals: 0, pacing: 0 });

  // Food review additions
  const [foodRatings, setFoodRatings] = useState<Record<string, number>>({ taste: 0, value: 0, vibe: 0 });

  // Place review additions — price range and opening hours removed

  // Shared
  const [categories, setCategories]       = useState<string[]>([]);
  const [gallery, setGallery]             = useState<GalleryImage[]>([]);
  const galleryUploading                  = gallery.some(g => g.uploading);
  const [submitting, setSubmitting]       = useState(false);
  const [error, setError]                 = useState("");
  const [profilePrompt, setProfilePrompt] = useState(false);

  // Progressive composer state
  const [composerEntryType, setComposerEntryType] = useState<ComposerEntryType | null>(null);
  const [composerEntry,     setComposerEntry]     = useState<any>(null);
  const [composerIntent,    setComposerIntent]    = useState<ComposerIntent | null>(null);
  const [discussContent,    setDiscussContent]    = useState("");
  const [composerRating,    setComposerRating]    = useState(0);
  const [reviewContent,     setReviewContent]     = useState("");
  const [quoteContent,      setQuoteContent]      = useState("");

  // Sync tab + pre-fill state when modal opens
  useEffect(() => {
    if (!open) return;
    if (editItem) {
      const tab = templateTypeToTab(editItem.templateType);
      setActiveTab(tab);
      if (tab === "update") {
        setUpdContent(editItem.title ?? "");
        if (editItem.communityTag) setCategories([editItem.communityTag]);
      } else if (tab === "art") {
        setArtTitle(editItem.showcaseTitle ?? "");
        setArtContent(editItem.title ?? "");
        if (editItem.communityTag) setCategories([editItem.communityTag]);
      } else if (tab === "itinerary") {
        setITitle(editItem.itineraryTitle ?? "");
        setIOverview(editItem.title ?? "");
        if (editItem.itineraryStops?.length) {
          setStops(editItem.itineraryStops.map((s, i) => ({
            id: String.fromCharCode(97 + i),
            name: s.name,
            location: "",
            note: s.note ?? "",
            image_url: s.image_url ?? "",
          })));
        }
        if (editItem.communityTag) setCategories([editItem.communityTag]);
      } else if (tab === "event") {
        setEvTitle(editItem.eventPostTitle ?? "");
        setEvDate(editItem.eventDate ?? "");
        setEvEndDate(editItem.endDate ?? "");
        setEvVenue(editItem.location ?? "");
        setEvCity(editItem.city ?? "");
        setEvDesc(editItem.title ?? "");
        setEvAddress(editItem.venueAddress ?? "");
        const adm = editItem.admission ?? "";
        if (adm && adm !== "Free") {
          const parts = adm.split(" ");
          setEvCurrency(parts[0] ?? "NGN");
          setEvAdmission(parts.slice(1).join(" "));
        } else {
          setEvAdmission("");
        }
        setEvTicketUrl(editItem.ticketUrl ?? "");
        setEvCategory(editItem.eventCategory ?? "");
        setEvRsvpEnabled(editItem.rsvpEnabled ?? false);
        setEvCapacity(editItem.rsvpCapacity ? String(editItem.rsvpCapacity) : "");
      } else if (tab === "review") {
        const subtypeMap: Record<string, ReviewSubtype> = {
          "book-review": "book", "music-review": "music",
          "film-review": "film", "food-review": "food", "hidden-gem": "place",
        };
        const sub = (subtypeMap[editItem.templateType ?? ""] ?? "film") as ReviewSubtype;
        setRevSubtype(sub);
        const subjectTitle = sub === "film" ? (editItem.filmTitle ?? "")
          : sub === "music" ? (editItem.musicTitle ?? "")
          : sub === "book" ? (editItem.bookTitle ?? "")
          : (editItem.locationName ?? "");
        setRevTitle(subjectTitle);
        // Extract the review body by stripping the subject title prefix
        const fullText = editItem.title ?? "";
        const prefix = subjectTitle ? subjectTitle + "\n\n" : "";
        setRevContent(prefix && fullText.startsWith(prefix) ? fullText.slice(prefix.length) : fullText);
        setRevRating(
          sub === "book"  ? (editItem.bookOverallRating  ?? 5)
          : sub === "music" ? (editItem.musicOverallRating ?? 5)
          : sub === "film"  ? (editItem.filmOverallRating  ?? 5)
          : (editItem.starRating ?? 5)
        );
        if (sub === "book") {
          setBookStatus(editItem.bookStatus ?? "");
          setBookRatings({ writing: editItem.bookRatingWriting ?? 0, story: editItem.bookRatingStory ?? 0, characters: editItem.bookRatingCharacters ?? 0, pacing: editItem.bookRatingPacing ?? 0 });
        } else if (sub === "music") {
          setMusicRatings({ production: editItem.musicRatingProduction ?? 0, lyrics: editItem.musicRatingLyrics ?? 0, replay: editItem.musicRatingReplay ?? 0, vibe: editItem.musicRatingVibe ?? 0 });
        } else if (sub === "film") {
          setFilmRatings({ story: editItem.filmRatingStory ?? 0, acting: editItem.filmRatingActing ?? 0, visuals: editItem.filmRatingVisuals ?? 0, pacing: editItem.filmRatingPacing ?? 0 });
        } else if (sub === "food") {
          setFoodRatings({ taste: editItem.foodRatingTaste ?? 0, value: editItem.foodRatingValue ?? 0, vibe: editItem.foodRatingVibe ?? 0 });
        }
        if (editItem.communityTag) setCategories([editItem.communityTag]);
      } else if (tab === "poll") {
        setPollQ(editItem.title ?? "");
        if (editItem.pollOptions?.length) {
          setPollOpts(editItem.pollOptions.map(o => o.text));
        }
      } else if (tab === "quote") {
        setQText(editItem.title ?? "");
        setQSource(editItem.quoteSource ?? "");
        setQAuthorInitialQuery(editItem.quoteAuthor);
        setQType(editItem.quoteType ?? "");
      }
      if (editItem.galleryImages?.length) {
        setGallery(editItem.galleryImages.map((url, i) => ({
          id: String(i),
          localUrl: url,
          serverUrl: url,
          uploading: false,
        })));
      }
      return;
    }
    // Normal (non-edit) open
    setActiveTab(initialTab);
    if (initialQuote?.authorEntry) setQAuthorEntry(initialQuote.authorEntry);
    if (initialQuote?.sourceEntry) setQSourceEntry(initialQuote.sourceEntry);
    if (initialQuote?.quoteType)   setQType(initialQuote.quoteType);
    setQAuthorInitialQuery(initialQuote?.authorName);
    if (initialReview) {
      setRevSubtype(initialReview.subtype);
      setRevEntry(initialReview.entry);
      setRevTitle(initialReview.entry.title);
    }
    if (initialEntry) {
      setComposerEntryType(initialEntry.entryType);
      setComposerEntry({ ...initialEntry.entry, slug: initialEntry.entry.slug ?? "", type: initialEntry.entryType });
    }
  }, [open, initialTab, initialQuote, initialReview, initialEntry, editItem]);

  // Auto-infer categories for the progressive composer
  useEffect(() => {
    if (!composerEntryType) return;
    const primaryMap: Record<ComposerEntryType, string> = {
      film: "Film", book: "Literature", music: "Music", place: "Travel", game: "Tech", art: "Art",
    };
    const primary = primaryMap[composerEntryType];
    const content = [discussContent, reviewContent, quoteContent].join(" ");
    const inferred = inferCategories(content);
    setCategories([primary, ...inferred.filter(c => c !== primary)].slice(0, 3));
  }, [composerEntryType, discussContent, reviewContent, quoteContent]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-infer hubs from content + #hashtags (all in background) — legacy tab UI only
  useEffect(() => {
    if (editItem) return; // edit mode: keep the existing tag, don't auto-override
    if (!hideTabs) return; // progressive mode has its own effect above
    const combined = [updContent, revTitle, revContent, artTitle, artContent, pollQ, qText, qSource, iTitle, iOverview, evTitle, evDesc].join(" ");
    const inferred = inferCategories(combined);
    // Tab-specific primary category takes the first slot
    let primary: string | null = null;
    if (activeTab === "art") primary = "Art";
    else if (activeTab === "itinerary") primary = "Travel";
    else if (activeTab === "review") {
      const map: Record<ReviewSubtype, string> = { food: "Food", music: "Music", book: "Literature", film: "Film", place: "" };
      primary = map[revSubtype] || null;
    }
    if (primary) {
      setCategories([primary, ...inferred.filter(c => c !== primary)].slice(0, 3));
    } else {
      setCategories(inferred);
    }
  }, [activeTab, revSubtype, updContent, revTitle, revContent, artTitle, artContent, pollQ, qText, qSource, iTitle, iOverview, evTitle, evDesc]);

  // Auto-compute overall star rating from breakdown when set
  useEffect(() => {
    if (revSubtype === "book") {
      const avg = averageRating(bookRatings);
      if (avg > 0) setRevRating(avg);
    } else if (revSubtype === "music") {
      const avg = averageRating(musicRatings);
      if (avg > 0) setRevRating(avg);
    } else if (revSubtype === "film") {
      const avg = averageRating(filmRatings);
      if (avg > 0) setRevRating(avg);
    } else if (revSubtype === "food") {
      const avg = averageRating(foodRatings);
      if (avg > 0) setRevRating(avg);
    }
  }, [bookRatings, musicRatings, filmRatings, foodRatings, revSubtype]);

  // Auto-compute composerRating from breakdown when in progressive review
  useEffect(() => {
    if (composerIntent !== "review") return;
    if (composerEntryType === "book") {
      const avg = averageRating(bookRatings);
      if (avg > 0) setComposerRating(avg);
    } else if (composerEntryType === "music") {
      const avg = averageRating(musicRatings);
      if (avg > 0) setComposerRating(avg);
    } else if (composerEntryType === "film") {
      const avg = averageRating(filmRatings);
      if (avg > 0) setComposerRating(avg);
    }
  }, [bookRatings, musicRatings, filmRatings, composerEntryType, composerIntent]);

  const resetAll = useCallback(() => {
    setUpdContent("");
    setRevTitle(""); setRevContent(""); setRevRating(5); setRevSubtype("film"); setRevEntry(null);
    setArtTitle(""); setArtContent("");
    setPollQ(""); setPollOpts(["", ""]);
    setQText(""); setQAuthorEntry(null); setQSource(""); setQSourceEntry(null); setQType(""); setQReflection("");
    setITitle(""); setIOverview("");
    setStops([{ id: "a", name: "", location: "", note: "", image_url: "" }, { id: "b", name: "", location: "", note: "", image_url: "" }]);
    setEvTitle(""); setEvDate(""); setEvEndDate(""); setEvVenue(""); setEvCity("");
    setEvDesc(""); setEvAdmission(""); setEvTicketUrl("");
    setEvAddress(""); setEvCategory(""); setEvOrganiser(null); setEvRsvpEnabled(false); setEvCapacity("");
    setPollDuration("3"); setPollDescription("");
    setICity(""); setIDurationPick(""); setIBudget(""); setIBestTime("");
    setShowcaseMedium("");
    setBookStatus(""); setBookRatings({ writing: 0, story: 0, characters: 0, pacing: 0 });
    setMusicRatings({ production: 0, lyrics: 0, replay: 0, vibe: 0 });
    setFilmRatings({ story: 0, acting: 0, visuals: 0, pacing: 0 });
    setFoodRatings({ taste: 0, value: 0, vibe: 0 });
    setGallery([]); setError("");
    setCategories([]);
    setComposerEntryType(null); setComposerEntry(null); setComposerIntent(null);
    setDiscussContent(""); setComposerRating(0); setReviewContent(""); setQuoteContent("");
  }, []);

  const MAX_GALLERY = 10;

  function handleGalleryImageUpload(file: File) {
    const id = Math.random().toString(36).slice(2);
    const localUrl = URL.createObjectURL(file);
    setGallery(prev => [...prev, { id, localUrl, uploading: true }].slice(0, MAX_GALLERY));
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    fetch("/api/community/upload-image", { method: "POST", body: fd })
      .then(res => res.json().then(data => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || "Upload failed");
        setGallery(prev => prev.map(g => g.id === id ? { ...g, uploading: false, serverUrl: data.url } : g));
      })
      .catch((e: any) => {
        setGallery(prev => prev.map(g => g.id === id ? { ...g, uploading: false, uploadError: e.message || "Upload failed" } : g));
      });
  }

  function removeGalleryImage(id: string) {
    setGallery(prev => {
      const img = prev.find(g => g.id === id);
      if (img) URL.revokeObjectURL(img.localUrl);
      return prev.filter(g => g.id !== id);
    });
  }

  async function handleStopImageUpload(stopId: string, file: File) {
    setStops(prev => prev.map(s => s.id === stopId ? { ...s, image_uploading: true } : s));
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/community/upload-image", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setStops(prev => prev.map(s => s.id === stopId ? { ...s, image_url: data.url, image_uploading: false } : s));
    } catch (e: any) {
      setError((e.message || "Stop image upload failed").replace(/<[^>]*>/g, "").trim());
      setStops(prev => prev.map(s => s.id === stopId ? { ...s, image_uploading: false } : s));
    }
  }

  async function handleProgressiveSubmit() {
    if (!composerEntryType || !composerEntry || !composerIntent) return;
    setError("");
    if (!isProfileComplete(session)) { setProfilePrompt(true); return; }
    setSubmitting(true);
    try {
      if (composerIntent === "quote") {
        const quoteTypeMap: Partial<Record<ComposerEntryType, string>> = {
          book: "Literature", film: "Film", music: "Lyrics",
        };
        const res = await fetch("/api/quotes/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: quoteContent.trim(),
            author: composerEntry.about || composerEntry.title,
            source: composerEntry.title,
            linked_directory_id: composerEntry.id,
            quote_type: quoteTypeMap[composerEntryType] || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to post quote");
      } else {
        const cfg = ENTRY_TYPE_CONFIG[composerEntryType];
        const entryFields: Record<string, unknown> = {
          linked_directory_id:   composerEntry.id,
          linked_directory_slug: composerEntry.slug,
        };
        if (composerEntryType === "film") {
          entryFields.film_title = composerEntry.title;
          if (composerEntry.about)      entryFields.film_director    = composerEntry.about;
          if (composerEntry.thumbnail)  entryFields.film_cover_url   = composerEntry.thumbnail;
        } else if (composerEntryType === "book") {
          entryFields.book_title = composerEntry.title;
          if (composerEntry.about)      entryFields.book_author      = composerEntry.about;
          if (composerEntry.thumbnail)  entryFields.book_cover_url   = composerEntry.thumbnail;
        } else if (composerEntryType === "music") {
          entryFields.music_title = composerEntry.title;
          if (composerEntry.about)      entryFields.music_artist     = composerEntry.about;
          if (composerEntry.thumbnail)  entryFields.music_cover_url  = composerEntry.thumbnail;
          if (composerEntry.previewUrl) entryFields.music_preview_url = composerEntry.previewUrl;
        } else if (composerEntryType === "place") {
          entryFields.location_name = composerEntry.title;
          if (composerEntry.city) entryFields.location_city = composerEntry.city;
        } else if (composerEntryType === "game") {
          entryFields.game_title = composerEntry.title;
          if (composerEntry.about)      entryFields.game_studio      = composerEntry.about;
          if (composerEntry.thumbnail)  entryFields.game_cover_url   = composerEntry.thumbnail;
        } else if (composerEntryType === "art") {
          entryFields.artwork_title = composerEntry.title;
          if (composerEntry.about)      entryFields.artwork_artist   = composerEntry.about;
          if (composerEntry.thumbnail)  entryFields.artwork_image_url = composerEntry.thumbnail;
        }

        let template_type: string;
        const payload: Record<string, unknown> = {
          tag: categories[0] ?? "",
          tags: categories,
          ...entryFields,
        };

        if (composerIntent === "discuss") {
          if (!discussContent.trim()) throw new Error("Write something to discuss.");
          template_type = "post";
          payload.text = discussContent.trim();
        } else {
          const isPrivateShelf =
            (composerEntryType === "film"  && filmShelfStatus === "Want to Watch") ||
            (composerEntryType === "book"  && (bookStatus === "Want to Read" || bookStatus === "Reading")) ||
            (composerEntryType === "music" && musicShelfStatus === "Want to Listen");
          if (!isPrivateShelf && composerRating === 0) throw new Error("Pick a star rating first.");
          template_type = cfg.reviewTemplate;
          payload.text = reviewContent.trim();
          if (isPrivateShelf) {
            payload.status = "private";
          } else {
            payload.star_rating = composerRating;
            if (composerEntryType === "film")  payload.film_overall_rating  = composerRating;
            if (composerEntryType === "book")  payload.book_overall_rating  = composerRating;
            if (composerEntryType === "music") payload.music_overall_rating = composerRating;
            if (composerEntryType === "game")  payload.game_overall_rating  = composerRating;
            if (composerEntryType === "art")   payload.art_overall_rating   = composerRating;
          }
          if (composerEntryType === "film"  && filmShelfStatus)  payload.film_shelf_status  = filmShelfStatus;
          if (composerEntryType === "book"  && bookStatus)        payload.book_status        = bookStatus;
          if (composerEntryType === "music" && musicShelfStatus)  payload.music_shelf_status = musicShelfStatus;
          if (composerEntryType === "film" && filmShelfStatus !== "Want to Watch") {
            payload.film_rating_story   = filmRatings.story;
            payload.film_rating_acting  = filmRatings.acting;
            payload.film_rating_visuals = filmRatings.visuals;
            payload.film_rating_pacing  = filmRatings.pacing;
          }
          if (composerEntryType === "book" && bookStatus === "Finished") {
            payload.book_rating_writing    = bookRatings.writing;
            payload.book_rating_story      = bookRatings.story;
            payload.book_rating_characters = bookRatings.characters;
            payload.book_rating_pacing     = bookRatings.pacing;
          }
          if (composerEntryType === "book" && bookStatus === "Reading") {
            if (bookProgressPages) payload.book_progress_pages = Number(bookProgressPages);
            if (bookProgressTotal) payload.book_progress_total = Number(bookProgressTotal);
            if (bookReadingPace)   payload.book_reading_pace   = bookReadingPace;
            if (bookReadingMood)   payload.book_reading_mood   = bookReadingMood;
          }
          if (composerEntryType === "music" && musicShelfStatus !== "Want to Listen") {
            payload.music_rating_production = musicRatings.production;
            payload.music_rating_lyrics     = musicRatings.lyrics;
            payload.music_rating_replay     = musicRatings.replay;
            payload.music_rating_vibe       = musicRatings.vibe;
          }
          if (composerEntryType === "place" && gallery.length > 0) {
            payload.gallery_images = gallery
              .filter(g => g.serverUrl)
              .map(g => g.serverUrl as string);
          }
        }

        payload.template_type = template_type;
        if (hubId) payload.hub_id = hubId;

        const res = await fetch("/api/community/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to post");
      }

      resetAll();
      onClose();
      onSuccess?.();
    } catch (e: any) {
      setError((e.message || "Something went wrong. Please try again.").replace(/<[^>]*>/g, "").trim());
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit() {
    if (!editItem && !hideTabs) return handleProgressiveSubmit();
    setError("");
    if (!isProfileComplete(session)) { setProfilePrompt(true); return; }
    setSubmitting(true);
    try {
      if (editItem) {
        const editPayload: Record<string, any> = {
          postId: editItem.wpId,
          tag: categories[0] ?? "",
        };
        if (activeTab === "update") {
          if (!updContent.trim()) throw new Error("Post content is required");
          editPayload.template_type = "post";
          editPayload.text = updContent.trim();
        } else if (activeTab === "art") {
          if (!artContent.trim()) throw new Error("Description is required");
          editPayload.template_type = "project";
          editPayload.text = artTitle.trim() ? `${artTitle.trim()}\n\n${artContent.trim()}` : artContent.trim();
          editPayload.showcase_title = artTitle.trim();
        } else if (activeTab === "itinerary") {
          if (!iOverview.trim()) throw new Error("Overview is required");
          editPayload.template_type = "itinerary";
          editPayload.text = iTitle.trim() ? `${iTitle.trim()}\n\n${iOverview.trim()}` : iOverview.trim();
          editPayload.itinerary_title = iTitle.trim();
          const validStops = stops.filter(s => s.name.trim());
          editPayload.itinerary_stops = validStops.map(s => ({
            name: s.name.trim(), lat: 0, lng: 0,
            note: [s.location.trim(), s.note.trim()].filter(Boolean).join(" — "),
            image_url: s.image_url || "",
          }));
        } else if (activeTab === "event") {
          if (!evTitle.trim()) throw new Error("Event title is required");
          if (!evDate) throw new Error("Event date is required");
          editPayload.template_type = "event";
          editPayload.text = evDesc.trim() || evTitle.trim();
          editPayload.event_title = evTitle.trim();
          editPayload.event_date = evDate;
          if (evEndDate) editPayload.event_end_date = evEndDate;
          editPayload.event_venue = evVenue.trim();
          editPayload.event_city = evCity.trim();
          editPayload.event_address = evAddress.trim() || evVenue.trim();
          editPayload.event_admission = evAdmission.trim() ? `${evCurrency} ${evAdmission.trim()}` : "Free";
          if (evTicketUrl.trim()) editPayload.ticket_url = evTicketUrl.trim();
          if (evCategory) editPayload.event_category = evCategory;
          editPayload.rsvp_enabled = evRsvpEnabled;
          if (evRsvpEnabled && evCapacity.trim()) editPayload.rsvp_capacity = parseInt(evCapacity);
        } else if (activeTab === "review") {
          if (!revContent.trim()) throw new Error("Review content is required");
          editPayload.template_type = REVIEW_TEMPLATE[revSubtype];
          editPayload.text = revContent.trim();
        } else if (activeTab === "poll") {
          if (!pollQ.trim()) throw new Error("Poll question is required");
          editPayload.template_type = "poll";
          editPayload.text = pollQ.trim();
        } else {
          throw new Error("This post type cannot be edited.");
        }
        const editRes = await fetch("/api/community/edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(editPayload),
        });
        const editData = await editRes.json().catch(() => ({}));
        if (!editRes.ok) throw new Error((editData as any).error || "Edit failed.");
        resetAll();
        onClose();
        onSuccess?.();
        return;
      }

      if (activeTab === "quote") {
        if (!qText.trim()) throw new Error("Quote text is required");
        if (!qAuthorEntry) throw new Error("Search the directory to pick who said this.");
        const res = await fetch("/api/quotes/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: qText.trim(),
            author: qAuthorEntry.title,
            source: (qSourceEntry?.title || qSource).trim() || undefined,
            quote_author_directory_id: qAuthorEntry?.id || undefined,
            linked_directory_id: qSourceEntry?.id || undefined,
            sharing_reason: qReflection.trim() || undefined,
            quote_type: qType || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to post quote");
      } else {
        let template_type = "";
        const payload: Record<string, unknown> = { tag: categories[0] ?? "", tags: categories };

        if (activeTab === "update") {
          template_type = "post";
          if (!updContent.trim()) throw new Error("Post content is required");
          payload.text = updContent.trim();
          const uploaded = gallery.filter(g => g.serverUrl).map(g => g.serverUrl!);
          if (uploaded.length > 0) { payload.imageUrl = uploaded[0]; payload.gallery_images = uploaded; }
        } else if (activeTab === "review") {
          template_type = REVIEW_TEMPLATE[revSubtype];
          const isShelfPrivateWeb =
            (revSubtype === "book"  && ["Want to Read", "Reading"].includes(bookStatus)) ||
            (revSubtype === "music" && musicShelfStatus === "Want to Listen") ||
            (revSubtype === "film"  && filmShelfStatus === "Want to Watch");
          if (!isShelfPrivateWeb && !revContent.trim()) throw new Error("Review content is required");
          if (revSubtype === "place") {
            const placeName = revEntry?.title || revTitle.trim();
            payload.location_name = placeName;
            payload.text = revContent.trim();
            if (revEntry?.id) payload.linked_directory_id = revEntry.id;
            if (revEntry?.slug) payload.linked_directory_slug = revEntry.slug;
          } else if (revSubtype === "food") {
            const foodName = revEntry?.title || revTitle.trim();
            payload.text = foodName ? `${foodName}\n\n${revContent.trim()}` : revContent.trim();
            if (revEntry?.id) payload.linked_directory_id = revEntry.id;
            if (revEntry?.slug) payload.linked_directory_slug = revEntry.slug;
          } else {
            // book / music / film — send only the review body; the title
            // is already carried in film_title / music_title / book_title below
            // and should NOT be prepended to post_content.
            payload.text = revContent.trim();
            if (revEntry?.id) {
              payload.linked_directory_id = revEntry.id;
              if (revEntry?.slug) payload.linked_directory_slug = revEntry.slug;
              if (revSubtype === "book") {
                payload.book_title = revEntry.title;
                payload.book_author = revEntry.about;
                if (revEntry.thumbnail) payload.book_cover_url = revEntry.thumbnail;
              } else if (revSubtype === "music") {
                payload.music_title = revEntry.title;
                payload.music_artist = revEntry.about;
                if (revEntry.thumbnail) payload.music_cover_url = revEntry.thumbnail;
                if (revEntry.previewUrl) payload.music_preview_url = revEntry.previewUrl;
              } else if (revSubtype === "film") {
                payload.film_title = revEntry.title;
                payload.film_director = revEntry.about;
                if (revEntry.thumbnail) payload.film_cover_url = revEntry.thumbnail;
              }
            }
          }
          // Extended per-subtype fields
          if (revSubtype === "book") {
            if (bookStatus) payload.book_status = bookStatus;
            if (bookStatus === "Finished" || !bookStatus) {
              payload.book_overall_rating = revRating;
              if (bookRatings.writing)    payload.book_rating_writing    = bookRatings.writing;
              if (bookRatings.story)      payload.book_rating_story      = bookRatings.story;
              if (bookRatings.characters) payload.book_rating_characters = bookRatings.characters;
              if (bookRatings.pacing)     payload.book_rating_pacing     = bookRatings.pacing;
            }
            if (bookStatus === "Reading") {
              if (bookProgressPages) payload.book_progress_pages = Number(bookProgressPages);
              if (bookProgressTotal) payload.book_progress_total = Number(bookProgressTotal);
              if (bookReadingPace)   payload.book_reading_pace   = bookReadingPace;
              if (bookReadingMood)   payload.book_reading_mood   = bookReadingMood;
            }
          } else if (revSubtype === "music") {
            if (musicShelfStatus) payload.music_shelf_status = musicShelfStatus;
            if (musicShelfStatus === "Listened" || !musicShelfStatus) {
              payload.music_overall_rating = revRating;
              if (musicRatings.production) payload.music_rating_production = musicRatings.production;
              if (musicRatings.lyrics)     payload.music_rating_lyrics    = musicRatings.lyrics;
              if (musicRatings.replay)     payload.music_rating_replay    = musicRatings.replay;
              if (musicRatings.vibe)       payload.music_rating_vibe      = musicRatings.vibe;
            }
          } else if (revSubtype === "film") {
            if (filmShelfStatus) payload.film_shelf_status = filmShelfStatus;
            if (filmShelfStatus === "Watched" || !filmShelfStatus) {
              payload.film_overall_rating = revRating;
              if (filmRatings.story)   payload.film_rating_story   = filmRatings.story;
              if (filmRatings.acting)  payload.film_rating_acting  = filmRatings.acting;
              if (filmRatings.visuals) payload.film_rating_visuals = filmRatings.visuals;
              if (filmRatings.pacing)  payload.film_rating_pacing  = filmRatings.pacing;
            }
          } else if (revSubtype === "food") {
            if (foodRatings.taste) payload.food_rating_taste = foodRatings.taste;
            if (foodRatings.value) payload.food_rating_value = foodRatings.value;
            if (foodRatings.vibe)  payload.food_rating_vibe  = foodRatings.vibe;
          } else if (revSubtype === "place") {
          }
          payload.star_rating = revRating;
          const uploaded = gallery.filter(g => g.serverUrl).map(g => g.serverUrl!);
          if (uploaded.length > 0) { payload.imageUrl = uploaded[0]; payload.gallery_images = uploaded; }
        } else if (activeTab === "art") {
          template_type = "project";
          if (!artContent.trim()) throw new Error("Description is required");
          payload.text = artTitle.trim() ? `${artTitle.trim()}\n\n${artContent.trim()}` : artContent.trim();
          if (showcaseMedium) payload.showcase_medium = showcaseMedium;
          const uploaded = gallery.filter(g => g.serverUrl).map(g => g.serverUrl!);
          if (uploaded.length > 0) { payload.imageUrl = uploaded[0]; payload.gallery_images = uploaded; }
        } else if (activeTab === "poll") {
          template_type = "poll";
          if (!pollQ.trim()) throw new Error("Poll question is required");
          const opts = pollOpts.filter(o => o.trim());
          if (opts.length < 2) throw new Error("Add at least 2 poll options");
          payload.text = pollQ.trim();
          payload.poll_options = opts.map(o => ({ text: o.trim() }));
          if (pollDescription.trim()) payload.poll_description = pollDescription.trim();
          const days = parseInt(pollDuration);
          const exp = new Date();
          exp.setDate(exp.getDate() + days);
          payload.poll_expires_at = exp.toISOString();
        } else if (activeTab === "itinerary") {
          template_type = "itinerary";
          if (!iOverview.trim()) throw new Error("Overview is required");
          payload.text = iTitle.trim() ? `${iTitle.trim()}\n\n${iOverview.trim()}` : iOverview.trim();
          const validStops = stops.filter(s => s.name.trim());
          if (validStops.length === 0) throw new Error("Add at least one stop");
          payload.itinerary_stops = validStops.map(s => ({
            name: s.name.trim(),
            lat: 0,
            lng: 0,
            note: [s.location.trim(), s.note.trim()].filter(Boolean).join(" — "),
            image_url: s.image_url || "",
          }));
          if (iCity.trim()) payload.itinerary_city = iCity.trim();
          if (iDurationPick) payload.itinerary_duration = iDurationPick;
          if (iBudget) payload.itinerary_budget = iBudget;
          if (iBestTime.trim()) payload.itinerary_best_time = iBestTime.trim();
        } else if (activeTab === "event") {
          template_type = "event";
          if (!evTitle.trim()) throw new Error("Event title is required");
          if (!evDate) throw new Error("Event date is required");
          payload.text = evDesc.trim() || evTitle.trim();
          payload.event_title = evTitle.trim();
          payload.event_date = evDate;
          if (evEndDate) payload.event_end_date = evEndDate;
          payload.event_venue = evVenue.trim();
          payload.event_city = evCity.trim();
          payload.event_address = evAddress.trim() || evVenue.trim();
          const admissionNum = evAdmission.trim();
          payload.event_admission = admissionNum
            ? `${evCurrency} ${admissionNum}`
            : "Free";
          if (evTicketUrl.trim()) payload.ticket_url = evTicketUrl.trim();
          if (evCategory) payload.event_category = evCategory;
          if (evOrganiser?.id) payload.organiser_directory_id = evOrganiser.id;
          payload.rsvp_enabled = evRsvpEnabled;
          if (evRsvpEnabled && evCapacity.trim()) payload.rsvp_capacity = parseInt(evCapacity);
          if (evRsvpEnabled && evRsvpPrice.trim()) {
            const p = parseInt(evRsvpPrice, 10);
            if (p > 0) { payload.rsvp_price = p; payload.rsvp_price_currency = evCurrency; }
          }
          const uploaded = gallery.filter(g => g.serverUrl).map(g => g.serverUrl!);
          if (uploaded.length > 0) { payload.imageUrl = uploaded[0]; payload.gallery_images = uploaded; }
        }

        payload.template_type = template_type;
        if (hubId) payload.hub_id = hubId;

        const res = await fetch("/api/community/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to post");
      }

      resetAll();
      onClose();
      onSuccess?.();
    } catch (e: any) {
      const raw = e.message || "Something went wrong. Please try again.";
      setError(raw.replace(/<[^>]*>/g, "").trim());
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    resetAll();
    onClose();
  }

  if (!open) return null;

  const tabLabel = TABS.find(t => t.key === activeTab)?.label ?? "Post";

  return (
    <div className="cm-backdrop" role="dialog" aria-modal="true" aria-label="Create post" onClick={e => e.target === e.currentTarget && handleClose()}>
      <div className="cm-card">

        {/* Header */}
        <div className="cm-header">
          <div />
          <div className="cm-header-title">
            <span className="cm-title">{editItem ? "Edit post" : "Create Post"}</span>
            {!editItem && hideTabs && <span className="cm-type-badge">{tabLabel}</span>}
          </div>
          <button type="button" className="cm-close" onClick={handleClose} aria-label="Close">✕</button>
        </div>

        {/* Body */}
        <div className="cm-body">
          {error && <p className="cm-error">{renderMessageWithUpgradeLink(error)}</p>}

          {/* ── PROGRESSIVE COMPOSER (new default create flow) ── */}
          {!editItem && !hideTabs && (
            <>
              {/* Step 1: What is it? — hidden when caller already supplied initialEntry */}
              {!initialEntry && (
                <div className="cm-field">
                  <label className="cm-label">What is it?</label>
                  <div className="cm-entry-type-row">
                    {COMPOSER_ENTRY_TYPES.map(type => (
                      <button
                        key={type}
                        type="button"
                        className={`cm-entry-type-btn${composerEntryType === type ? " cm-entry-type-btn--active" : ""}`}
                        onClick={() => {
                          setComposerEntryType(type);
                          setComposerEntry(null); setComposerIntent(null);
                          setDiscussContent(""); setComposerRating(0); setReviewContent(""); setQuoteContent("");
                        }}
                      >
                        <span className="cm-entry-type-emoji" aria-hidden="true">{ENTRY_TYPE_EMOJI[type]}</span>
                        <span className="cm-entry-type-label">{ENTRY_TYPE_CONFIG[type].label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 2: Search — hidden when caller pre-filled the entry */}
              {composerEntryType && !initialEntry && (
                <div className="cm-field">
                  <DirectorySearch
                    value={composerEntry}
                    onChange={(e) => {
                      setComposerEntry(e);
                      if (!e) { setComposerIntent(null); setDiscussContent(""); setComposerRating(0); setReviewContent(""); setQuoteContent(""); }
                    }}
                    typeFilter={ENTRY_TYPE_CONFIG[composerEntryType].typeFilter}
                    aboutFieldLabel={ENTRY_TYPE_CONFIG[composerEntryType].aboutFieldLabel}
                    externalSource={ENTRY_TYPE_CONFIG[composerEntryType].externalSource}
                    placeholder={ENTRY_TYPE_CONFIG[composerEntryType].searchPlaceholder}
                  />
                </div>
              )}

              {/* Pre-filled entry from caller: locked card with type pill */}
              {composerEntryType && initialEntry && composerEntry && (
                <div className="cm-prefill-card">
                  {composerEntry.thumbnail && (
                    <img src={composerEntry.thumbnail} alt="" className="cm-prefill-thumb" />
                  )}
                  <div className="cm-prefill-info">
                    <span className="cm-prefill-title">{composerEntry.title}</span>
                    {composerEntry.about && (
                      <span className="cm-prefill-sub">
                        {composerEntry.about}
                        {composerEntry.city ? ` · ${composerEntry.city}` : ""}
                      </span>
                    )}
                  </div>
                  {(() => {
                    const Icon = ENTRY_TYPE_ICON[composerEntryType];
                    return (
                      <span className="cm-prefill-type-pill">
                        <Icon size={12} strokeWidth={2} aria-hidden="true" />
                        {ENTRY_TYPE_CONFIG[composerEntryType].label}
                      </span>
                    );
                  })()}
                </div>
              )}

              {/* Step 3: What do you want to do? */}
              {composerEntry && (
                <div className="cm-field">
                  <label className="cm-label">What do you want to do?</label>
                  <div className="cm-intent-row">
                    {(["discuss", "review", "quote"] as ComposerIntent[]).map(intent => (
                      <button
                        key={intent}
                        type="button"
                        className={`cm-intent-btn${composerIntent === intent ? " cm-intent-btn--active" : ""}`}
                        onClick={() => {
                          if (composerIntent === intent) {
                            setComposerIntent(null);
                          } else {
                            setComposerIntent(intent);
                            setDiscussContent(""); setComposerRating(0); setReviewContent(""); setQuoteContent("");
                          }
                        }}
                      >
                        {intent === "discuss" ? "Discuss it" : intent === "review" ? "Review it" : "Quote it"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 4a: Discuss it — requires text */}
              {composerEntry && composerIntent === "discuss" && (
                <div className="cm-field">
                  <textarea
                    className="cm-textarea"
                    placeholder="What do you think?"
                    value={discussContent}
                    onChange={e => setDiscussContent(e.target.value)}
                    rows={4}
                    autoFocus
                  />
                </div>
              )}

              {/* Step 4b: Review it — per-type shelf, breakdown, and ratings */}
              {composerEntry && composerIntent === "review" && (
                <>
                  {composerEntryType === "film" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you seen it?</label>
                      <div className="cm-review-pills">
                        {["Want to Watch", "Watched"].map(s => (
                          <button key={s} type="button"
                            className={`cm-pill${filmShelfStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setFilmShelfStatus(filmShelfStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {composerEntryType === "book" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you read it?</label>
                      <div className="cm-review-pills">
                        {["Want to Read", "Reading", "Finished"].map(s => (
                          <button key={s} type="button"
                            className={`cm-pill${bookStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setBookStatus(bookStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {composerEntryType === "music" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you listened?</label>
                      <div className="cm-review-pills">
                        {["Want to Listen", "Listened"].map(s => (
                          <button key={s} type="button"
                            className={`cm-pill${musicShelfStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setMusicShelfStatus(musicShelfStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {composerEntryType === "book" && bookStatus === "Reading" && (
                    <div className="cm-field">
                      <label className="cm-label">Progress <span className="cm-label-opt">(optional)</span></label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input className="cm-input" type="number" min="0" placeholder="Pages read"
                          value={bookProgressPages} onChange={e => setBookProgressPages(e.target.value)} style={{ flex: 1 }} />
                        <input className="cm-input" type="number" min="0" placeholder="Total pages"
                          value={bookProgressTotal} onChange={e => setBookProgressTotal(e.target.value)} style={{ flex: 1 }} />
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                        <select className="cm-input" value={bookReadingPace} onChange={e => setBookReadingPace(e.target.value)} style={{ flex: 1 }}>
                          <option value="">Pace…</option>
                          {["Slow", "Steady", "Fast"].map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                        <select className="cm-input" value={bookReadingMood} onChange={e => setBookReadingMood(e.target.value)} style={{ flex: 1 }}>
                          <option value="">Mood…</option>
                          {["Loving it", "It's okay", "Struggling", "On hold"].map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                    </div>
                  )}
                  {(composerEntryType === "place" ||
                    composerEntryType === "game" ||
                    composerEntryType === "art" ||
                    (composerEntryType === "film"  && filmShelfStatus === "Watched") ||
                    (composerEntryType === "book"  && bookStatus === "Finished") ||
                    (composerEntryType === "music" && musicShelfStatus === "Listened")
                  ) && (
                    <div className="cm-field">
                      {composerEntryType === "place" ? (
                        <>
                          <label className="cm-label">Overall rating <span className="cm-label-req">*</span></label>
                          <StarRating value={composerRating} onChange={setComposerRating} />
                        </>
                      ) : (
                        <div className="cm-ratings-header">
                          <span className="cm-label">Rating <span className="cm-label-req">*</span></span>
                          <div className="cm-overall-mini" aria-label={`Overall: ${composerRating} stars`}>
                            {[1,2,3,4,5].map(n => (
                              <button key={n} type="button"
                                className={`cm-overall-star${n <= composerRating ? " cm-overall-star--on" : ""}`}
                                onClick={() => setComposerRating(n)}
                                aria-label={`Set overall to ${n}`}
                              >{n <= composerRating ? "★" : "☆"}</button>
                            ))}
                          </div>
                        </div>
                      )}
                      {composerEntryType === "film" && (
                        <MultiRating
                          ratings={[
                            { label: "Story",   key: "story",   value: filmRatings.story },
                            { label: "Acting",  key: "acting",  value: filmRatings.acting },
                            { label: "Visuals", key: "visuals", value: filmRatings.visuals },
                            { label: "Pacing",  key: "pacing",  value: filmRatings.pacing },
                          ]}
                          onChange={(key, v) => setFilmRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                      {composerEntryType === "book" && (
                        <MultiRating
                          ratings={[
                            { label: "Writing",    key: "writing",    value: bookRatings.writing },
                            { label: "Story",      key: "story",      value: bookRatings.story },
                            { label: "Characters", key: "characters", value: bookRatings.characters },
                            { label: "Pacing",     key: "pacing",     value: bookRatings.pacing },
                          ]}
                          onChange={(key, v) => setBookRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                      {composerEntryType === "music" && (
                        <MultiRating
                          ratings={[
                            { label: "Production", key: "production", value: musicRatings.production },
                            { label: "Lyrics",     key: "lyrics",     value: musicRatings.lyrics },
                            { label: "Replay",     key: "replay",     value: musicRatings.replay },
                            { label: "Vibe",       key: "vibe",       value: musicRatings.vibe },
                          ]}
                          onChange={(key, v) => setMusicRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                    </div>
                  )}
                  {(composerEntryType === "film"  && filmShelfStatus === "Want to Watch") ||
                   (composerEntryType === "book"  && bookStatus === "Want to Read") ||
                   (composerEntryType === "music" && musicShelfStatus === "Want to Listen") ? (
                    <div className="cm-field">
                      <label className="cm-label">Notes <span className="cm-label-opt">(optional)</span></label>
                      <textarea className="cm-textarea"
                        placeholder="Any notes about why you're adding this…"
                        value={reviewContent} onChange={e => setReviewContent(e.target.value)} rows={3} />
                    </div>
                  ) : (composerEntryType === "book" && !bookStatus) ||
                      (composerEntryType === "film" && !filmShelfStatus) ||
                      (composerEntryType === "music" && !musicShelfStatus) ? null : (
                    <div className="cm-field">
                      <textarea className="cm-textarea"
                        placeholder={
                          composerEntryType === "place" ? "Review: What makes it worth visiting?" :
                          composerEntryType === "music" ? "Review: What does this make you feel?" :
                          composerEntryType === "book"  ? "Review: What stayed with you?" :
                          composerEntryType === "film"  ? "Review: What made it memorable?" :
                          "Write a review… (optional)"
                        }
                        value={reviewContent} onChange={e => setReviewContent(e.target.value)} rows={4} />
                    </div>
                  )}
                  {composerEntryType === "place" && (
                    <div className="cm-field">
                      <label className="cm-label">Photos <span className="cm-label-opt">(optional, up to 10)</span></label>
                      <MultiImageUpload gallery={gallery} onUpload={handleGalleryImageUpload} onRemove={removeGalleryImage} />
                    </div>
                  )}
                </>
              )}

              {/* Step 4c: Quote it — requires quoted text */}
              {composerEntry && composerIntent === "quote" && (
                <div className="cm-field">
                  <textarea
                    className="cm-textarea cm-textarea--serif"
                    placeholder={`"The line that stayed with you…"`}
                    value={quoteContent}
                    onChange={e => setQuoteContent(e.target.value)}
                    rows={4}
                    autoFocus
                  />
                </div>
              )}
            </>
          )}

          {/* ── LEGACY TAB CONTENT (edit mode + Quick-Compose via hideTabs) ── */}
          {(editItem || hideTabs) && (<>

          {/* ── UPDATE ── */}
          {activeTab === "update" && (
            <>
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="Share what's happening in culture right now…"
                  value={updContent}
                  onChange={e => setUpdContent(e.target.value)}
                  rows={5}
                />
              </div>
              {!editItem && (
                <div className="cm-field">
                  <label className="cm-label">Photos <span className="cm-label-opt">(optional, up to 10)</span></label>
                  <MultiImageUpload gallery={gallery} onUpload={handleGalleryImageUpload} onRemove={removeGalleryImage} />
                </div>
              )}
            </>
          )}

          {/* ── REVIEW ── */}
          {activeTab === "review" && (
            <>
              {!editItem && (
                <div className="cm-rev-type-row" role="group" aria-label="Review type">
                  {([
                    { key: "film",  Icon: Film,     label: "Film"  },
                    { key: "book",  Icon: BookOpen, label: "Book"  },
                    { key: "music", Icon: Music2,   label: "Music" },
                    { key: "place", Icon: MapPin,   label: "Place" },
                  ] as { key: ReviewSubtype; Icon: LucideIcon; label: string }[]).map(({ key, Icon, label }) => (
                    <button
                      key={key}
                      type="button"
                      className={`cm-rev-type-btn${revSubtype === key ? " cm-rev-type-btn--active" : ""}`}
                      onClick={() => { setRevSubtype(key); setRevEntry(null); setRevTitle(""); setGallery([]); }}
                      aria-pressed={revSubtype === key}
                    >
                      <span className="cm-rev-type-icon" aria-hidden="true"><Icon size={16} strokeWidth={2} /></span>
                      <span className="cm-rev-type-label">{label}</span>
                    </button>
                  ))}
                </div>
              )}
              {editItem ? (
                <div className="cm-field">
                  <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--mute)", lineHeight: 1.5 }}>
                    Editing review of <strong style={{ color: "var(--ink)" }}>{revTitle || "this entry"}</strong>
                  </p>
                </div>
              ) : (
                <div className="cm-field">
                  <DirectorySearch
                    value={revEntry}
                    onChange={(entry) => { setRevEntry(entry); if (entry) setRevTitle(entry.title); }}
                    typeFilter={({ place: "place", food: "place", book: "book", music: "album", film: "film" } as Record<ReviewSubtype, string>)[revSubtype] ?? "place"}
                    aboutFieldLabel={{ book: "Author", music: "Artist", film: "Director" }[revSubtype as "book" | "music" | "film"] ?? undefined}
                    externalSource={({ place: "google_places", food: "google_places", book: "google_books", music: "spotify", film: "tmdb" } as const)[revSubtype]}
                    placeholder={({ place: "Place, restaurant or venue name…", food: "Place, restaurant or venue name…", book: "Book title…", music: "Song, single or album…", film: "Film title…" } as Record<ReviewSubtype, string>)[revSubtype] ?? "Search…"}
                  />
                </div>
              )}
              {!editItem && (
                <>
                  {/* Book status */}
                  {revSubtype === "book" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you read it?</label>
                      <div className="cm-review-pills">
                        {BOOK_STATUSES.map(s => (
                          <button
                            key={s}
                            type="button"
                            className={`cm-pill${bookStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setBookStatus(bookStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Music shelf status selector */}
                  {revSubtype === "music" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you listened?</label>
                      <div className="cm-review-pills">
                        {["Want to Listen", "Listened"].map(s => (
                          <button
                            key={s}
                            type="button"
                            className={`cm-pill${musicShelfStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setMusicShelfStatus(musicShelfStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Film shelf status selector */}
                  {revSubtype === "film" && (
                    <div className="cm-field">
                      <label className="cm-label">Have you seen it?</label>
                      <div className="cm-review-pills">
                        {["Want to Watch", "Watched"].map(s => (
                          <button
                            key={s}
                            type="button"
                            className={`cm-pill${filmShelfStatus === s ? " cm-pill--active" : ""}`}
                            onClick={() => setFilmShelfStatus(filmShelfStatus === s ? "" : s)}
                          >{s}</button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Book progress fields — shown only when status is Reading */}
                  {revSubtype === "book" && bookStatus === "Reading" && (
                    <div className="cm-field">
                      <label className="cm-label">Progress <span className="cm-label-opt">(optional)</span></label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          className="cm-input"
                          type="number"
                          min="0"
                          placeholder="Pages read"
                          value={bookProgressPages}
                          onChange={e => setBookProgressPages(e.target.value)}
                          style={{ flex: 1 }}
                        />
                        <input
                          className="cm-input"
                          type="number"
                          min="0"
                          placeholder="Total pages"
                          value={bookProgressTotal}
                          onChange={e => setBookProgressTotal(e.target.value)}
                          style={{ flex: 1 }}
                        />
                      </div>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                        <select className="cm-input" value={bookReadingPace} onChange={e => setBookReadingPace(e.target.value)} style={{ flex: 1 }}>
                          <option value="">Pace…</option>
                          {["Slow", "Steady", "Fast"].map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                        <select className="cm-input" value={bookReadingMood} onChange={e => setBookReadingMood(e.target.value)} style={{ flex: 1 }}>
                          <option value="">Mood…</option>
                          {["Loving it", "It's okay", "Struggling", "On hold"].map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Breakdown ratings — hidden for private shelf states */}
                  {(revSubtype === "food" ||
                    (revSubtype === "book"  && (bookStatus === "Finished" || !bookStatus)) ||
                    (revSubtype === "music" && (musicShelfStatus === "Listened" || !musicShelfStatus)) ||
                    (revSubtype === "film"  && (filmShelfStatus === "Watched" || !filmShelfStatus))
                  ) && (
                    <div className="cm-field">
                      <div className="cm-ratings-header">
                        <span className="cm-label">Ratings</span>
                        <div className="cm-overall-mini" aria-label={`Overall: ${revRating} stars`}>
                          {[1,2,3,4,5].map(n => (
                            <button key={n} type="button"
                              className={`cm-overall-star${n <= revRating ? " cm-overall-star--on" : ""}`}
                              onClick={() => setRevRating(n)}
                              aria-label={`Set overall to ${n}`}
                            >{n <= revRating ? "★" : "☆"}</button>
                          ))}
                        </div>
                      </div>
                      {revSubtype === "book" && (
                        <MultiRating
                          ratings={[
                            { label: "Writing", key: "writing", value: bookRatings.writing },
                            { label: "Story", key: "story", value: bookRatings.story },
                            { label: "Characters", key: "characters", value: bookRatings.characters },
                            { label: "Pacing", key: "pacing", value: bookRatings.pacing },
                          ]}
                          onChange={(key, v) => setBookRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                      {revSubtype === "music" && (
                        <MultiRating
                          ratings={[
                            { label: "Production", key: "production", value: musicRatings.production },
                            { label: "Lyrics", key: "lyrics", value: musicRatings.lyrics },
                            { label: "Replay", key: "replay", value: musicRatings.replay },
                            { label: "Vibe", key: "vibe", value: musicRatings.vibe },
                          ]}
                          onChange={(key, v) => setMusicRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                      {revSubtype === "film" && (
                        <MultiRating
                          ratings={[
                            { label: "Story", key: "story", value: filmRatings.story },
                            { label: "Acting", key: "acting", value: filmRatings.acting },
                            { label: "Visuals", key: "visuals", value: filmRatings.visuals },
                            { label: "Pacing", key: "pacing", value: filmRatings.pacing },
                          ]}
                          onChange={(key, v) => setFilmRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                      {revSubtype === "food" && (
                        <MultiRating
                          ratings={[
                            { label: "Taste", key: "taste", value: foodRatings.taste },
                            { label: "Value", key: "value", value: foodRatings.value },
                            { label: "Vibe", key: "vibe", value: foodRatings.vibe },
                          ]}
                          onChange={(key, v) => setFoodRatings(r => ({ ...r, [key]: v }))}
                        />
                      )}
                    </div>
                  )}


                  {/* Overall star rating — place only; food/music/book/film use breakdown auto-calc */}
                  {revSubtype === "place" && (
                    <div className="cm-field">
                      <label className="cm-label">Overall rating</label>
                      <StarRating value={revRating} onChange={setRevRating} />
                    </div>
                  )}
                </>
              )}

              {(() => {
                const isShelfLogOnly =
                  (revSubtype === "book"  && ["Want to Read", "Reading"].includes(bookStatus)) ||
                  (revSubtype === "music" && musicShelfStatus === "Want to Listen") ||
                  (revSubtype === "film"  && filmShelfStatus === "Want to Watch");
                return (
                  <div className="cm-field">
                    {isShelfLogOnly && (
                      <label className="cm-label">Notes <span className="cm-label-opt">(optional)</span></label>
                    )}
                    <textarea
                      className="cm-textarea"
                      placeholder={
                        ({ place: "Review: What makes it worth visiting?", food: "Review: What makes it worth visiting?", music: "Review: What does this make you feel?", book: "Review: What stayed with you?", film: "Review: What made it memorable?" } as Record<ReviewSubtype, string>)[revSubtype]
                      }
                      value={revContent}
                      onChange={e => setRevContent(e.target.value)}
                      rows={5}
                    />
                  </div>
                );
              })()}

              {!editItem && (revSubtype === "place" || revSubtype === "food") && (
                <div className="cm-field">
                  <label className="cm-label">Photos <span className="cm-label-opt">(optional, up to 10)</span></label>
                  <MultiImageUpload gallery={gallery} onUpload={handleGalleryImageUpload} onRemove={removeGalleryImage} />
                </div>
              )}
            </>
          )}

          {/* ── ART / SHOWCASE ── */}
          {activeTab === "art" && (
            <>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Name of the piece or project…"
                  value={artTitle}
                  onChange={e => setArtTitle(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Medium <span className="cm-label-opt">(optional)</span></label>
                <select
                  className="cm-input"
                  value={showcaseMedium}
                  onChange={e => setShowcaseMedium(e.target.value)}
                >
                  <option value="">Choose a medium</option>
                  {SHOWCASE_MEDIUMS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="Tell us about this work — the concept, the process, what inspired it…"
                  value={artContent}
                  onChange={e => setArtContent(e.target.value)}
                  rows={5}
                />
              </div>
              {!editItem && (
                <div className="cm-field">
                  <label className="cm-label">Visuals <span className="cm-label-opt">(up to 10)</span></label>
                  <MultiImageUpload gallery={gallery} onUpload={handleGalleryImageUpload} onRemove={removeGalleryImage} />
                </div>
              )}
            </>
          )}

          {/* ── POLL ── */}
          {activeTab === "poll" && (
            <>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Poll title"
                  value={pollQ}
                  onChange={e => setPollQ(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="Add some background or context for your question…"
                  value={pollDescription}
                  onChange={e => setPollDescription(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Options</label>
                <div className="cm-poll-options">
                  {pollOpts.map((opt, i) => (
                    <div key={i} className="cm-poll-opt-row">
                      <input
                        className="cm-input"
                        placeholder={`Option ${i + 1}…`}
                        value={opt}
                        onChange={e => {
                          const next = [...pollOpts];
                          next[i] = e.target.value;
                          setPollOpts(next);
                        }}
                      />
                      {pollOpts.length > 2 && (
                        <button
                          type="button"
                          className="cm-poll-remove"
                          onClick={() => setPollOpts(pollOpts.filter((_, j) => j !== i))}
                          aria-label="Remove option"
                        >✕</button>
                      )}
                    </div>
                  ))}
                  {pollOpts.length < 5 && (
                    <button
                      type="button"
                      className="cm-add-btn"
                      onClick={() => setPollOpts([...pollOpts, ""])}
                    >
                      <span aria-hidden="true">＋</span> Add option
                    </button>
                  )}
                </div>
              </div>
              <div className="cm-field">
                <label className="cm-label">Poll duration</label>
                <div className="cm-review-pills">
                  {POLL_DURATIONS.map(d => (
                    <button
                      key={d.value}
                      type="button"
                      className={`cm-pill${pollDuration === d.value ? " cm-pill--active" : ""}`}
                      onClick={() => setPollDuration(d.value)}
                    >{d.label}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ── QUOTE ── */}
          {activeTab === "quote" && (
            <>
              {/* Quote type — at the top so the source picker below adapts immediately */}
              <div className="cm-field">
                <label className="cm-label">Quote type <span className="cm-label-opt">(optional)</span></label>
                <select
                  className="cm-input"
                  value={qType}
                  onChange={e => { setQType(e.target.value); setQSourceEntry(null); }}
                  aria-label="Quote type"
                >
                  <option value="">Choose a type</option>
                  {QUOTE_TYPES.map(qt => (
                    <option key={qt} value={qt}>{qt}</option>
                  ))}
                </select>
              </div>

              {/* The quote */}
              <div className="cm-field">
                <textarea
                  className="cm-textarea cm-textarea--serif"
                  placeholder='"The quote that moved you…"'
                  value={qText}
                  onChange={e => setQText(e.target.value)}
                  rows={4}
                />
              </div>

              {/* Author — directory-backed picker, freeform fallback */}
              <div className="cm-field">
                <DirectorySearch
                  value={qAuthorEntry}
                  onChange={entry => setQAuthorEntry(entry)}
                  typeFilter="person"
                  placeholder="Who said it? *"
                  aboutFieldLabel="Known for"
                  initialQuery={qAuthorInitialQuery}
                />
              </div>

              {/* Source — directory search with external catalog when type has one; freeform for Speech/untyped; hidden for Person */}
              {QUOTE_SOURCE_TYPES[qType] ? (
                <div className="cm-field">
                  <DirectorySearch
                    value={qSourceEntry}
                    onChange={entry => setQSourceEntry(entry)}
                    typeFilter={QUOTE_SOURCE_TYPES[qType].type}
                    placeholder={QUOTE_SOURCE_TYPES[qType].label}
                    aboutFieldLabel={QUOTE_SOURCE_TYPES[qType].about}
                    externalSource={QUOTE_SOURCE_TYPES[qType].external}
                  />
                </div>
              ) : qType !== "Public Figure" ? (
                <div className="cm-field">
                  <input
                    className="cm-input"
                    placeholder="Source title"
                    value={qSource}
                    onChange={e => setQSource(e.target.value)}
                  />
                </div>
              ) : null}

              {/* Why does this resonate? */}
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="Share why this quote stayed with you…"
                  value={qReflection}
                  onChange={e => setQReflection(e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}

          {/* ── ITINERARY ── */}
          {activeTab === "itinerary" && (
            <>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Trip title"
                  value={iTitle}
                  onChange={e => setITitle(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="City or region"
                  value={iCity}
                  onChange={e => setICity(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Duration <span className="cm-label-opt">(optional)</span></label>
                <select
                  className="cm-input"
                  value={iDurationPick}
                  onChange={e => setIDurationPick(e.target.value)}
                  aria-label="Duration"
                >
                  <option value="">Choose a duration</option>
                  {ITINERARY_DURATIONS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="cm-field">
                <label className="cm-label">Budget <span className="cm-label-opt">(optional)</span></label>
                <div className="cm-review-pills">
                  {ITINERARY_BUDGETS.map(b => (
                    <button
                      key={b}
                      type="button"
                      className={`cm-pill cm-pill--flush${iBudget === b ? " cm-pill--active" : ""}`}
                      onClick={() => setIBudget(iBudget === b ? "" : b)}
                    >{b}</button>
                  ))}
                </div>
              </div>
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="Set the scene — who's this for, what's the vibe?"
                  value={iOverview}
                  onChange={e => setIOverview(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Best season or month"
                  value={iBestTime}
                  onChange={e => setIBestTime(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Stops</label>
                <div className="cm-stops">
                  {stops.map((stop, i) => (
                    <div key={stop.id} className="cm-stop-card">
                      <div className="cm-stop-header">
                        <span className="cm-stop-num">Stop {i + 1}</span>
                        {stops.length > 1 && (
                          <button
                            type="button"
                            className="cm-poll-remove"
                            onClick={() => setStops(stops.filter(s => s.id !== stop.id))}
                            aria-label="Remove stop"
                          >✕</button>
                        )}
                      </div>
                      <input
                        className="cm-input"
                        placeholder="Stop name / place…"
                        value={stop.name}
                        onChange={e => setStops(stops.map(s => s.id === stop.id ? { ...s, name: e.target.value } : s))}
                      />
                      <input
                        className="cm-input"
                        placeholder="Address or neighbourhood (optional)…"
                        value={stop.location}
                        onChange={e => setStops(stops.map(s => s.id === stop.id ? { ...s, location: e.target.value } : s))}
                      />
                      <textarea
                        className="cm-textarea"
                        placeholder="Tips, notes, what to do here…"
                        value={stop.note}
                        onChange={e => setStops(stops.map(s => s.id === stop.id ? { ...s, note: e.target.value } : s))}
                        rows={2}
                      />
                      {/* Per-stop photo */}
                      <div className="cm-stop-photo">
                        <input
                          id={`stop-img-${stop.id}`}
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={e => { if (e.target.files?.[0]) handleStopImageUpload(stop.id, e.target.files[0]); e.target.value = ""; }}
                        />
                        {stop.image_url ? (
                          <div className="cm-stop-photo-preview">
                            <img src={stop.image_url} alt="Stop photo" />
                            <button type="button" className="cm-stop-photo-remove" onClick={() => setStops(stops.map(s => s.id === stop.id ? { ...s, image_url: "" } : s))} aria-label="Remove photo">✕</button>
                          </div>
                        ) : (
                          <label htmlFor={`stop-img-${stop.id}`} className={`cm-stop-photo-add${stop.image_uploading ? " cm-stop-photo-add--uploading" : ""}`}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                            {stop.image_uploading ? "Uploading…" : "Add photo"}
                          </label>
                        )}
                      </div>
                    </div>
                  ))}
                  {stops.length < 8 && (
                    <button
                      type="button"
                      className="cm-add-btn"
                      onClick={() => setStops([...stops, { id: Math.random().toString(36).slice(2), name: "", location: "", note: "", image_url: "" }])}
                    >
                      <span aria-hidden="true">＋</span> Add a stop
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ── EVENT ── */}
          {activeTab === "event" && (
            <>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Event name"
                  value={evTitle}
                  onChange={e => setEvTitle(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <label className="cm-label">Category <span className="cm-label-opt">(optional)</span></label>
                {/* Single-select, so a dropdown reads clearer than a 12-pill row */}
                <select
                  className="cm-input"
                  value={evCategory}
                  onChange={e => setEvCategory(e.target.value)}
                  aria-label="Category"
                >
                  <option value="">Choose a category</option>
                  {EVENT_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="cm-field">
                <label className="cm-label">Start date &amp; time</label>
                {/* A compact flex pair, not a full-width grid — .cm-input's
                    own width: 100% was stretching each field to fill its
                    whole share of the row even though a native date/time
                    picker only needs a small box to show its content, which
                    read as oversized next to every other field. Fixed
                    widths here override that and let the two sit side by
                    side at their natural size, with flexShrink: 0 so a
                    narrow phone can't squash them. */}
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="cm-input"
                    type="date"
                    style={{ width: "150px", flexShrink: 0 }}
                    value={splitDT(evDate)[0]}
                    onChange={e => setEvDate(joinDT(e.target.value, splitDT(evDate)[1]))}
                  />
                  <input
                    className="cm-input"
                    type="time"
                    style={{ width: "110px", flexShrink: 0 }}
                    value={splitDT(evDate)[1]}
                    onChange={e => setEvDate(joinDT(splitDT(evDate)[0], e.target.value))}
                  />
                </div>
              </div>
              <div className="cm-field">
                <label className="cm-label">End date &amp; time <span className="cm-label-opt">(optional)</span></label>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="cm-input"
                    type="date"
                    style={{ width: "150px", flexShrink: 0 }}
                    value={splitDT(evEndDate)[0]}
                    onChange={e => setEvEndDate(joinDT(e.target.value, splitDT(evEndDate)[1]))}
                  />
                  <input
                    className="cm-input"
                    type="time"
                    style={{ width: "110px", flexShrink: 0 }}
                    value={splitDT(evEndDate)[1]}
                    onChange={e => setEvEndDate(joinDT(splitDT(evEndDate)[0], e.target.value))}
                  />
                </div>
              </div>
              <div className="cm-grid-2">
                <div className="cm-field">
                  <input
                    className="cm-input"
                    placeholder="Venue name"
                    value={evVenue}
                    onChange={e => setEvVenue(e.target.value)}
                  />
                </div>
                <div className="cm-field">
                  <input
                    className="cm-input"
                    placeholder="City"
                    value={evCity}
                    onChange={e => setEvCity(e.target.value)}
                  />
                </div>
              </div>
              <div className="cm-field">
                <input
                  className="cm-input"
                  placeholder="Street address"
                  value={evAddress}
                  onChange={e => setEvAddress(e.target.value)}
                />
              </div>
              <div className="cm-field">
                <DirectorySearch
                  value={evOrganiser}
                  onChange={entry => setEvOrganiser(entry)}
                  typeFilter="person"
                  placeholder="Organiser"
                  aboutFieldLabel="Known for"
                />
              </div>
              <div className="cm-field">
                <textarea
                  className="cm-textarea"
                  placeholder="What to expect…"
                  value={evDesc}
                  onChange={e => setEvDesc(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="cm-grid-2">
                <div className="cm-field">
                  <label className="cm-label">Admission <span className="cm-label-opt">(optional)</span></label>
                  <div className="cm-currency-row">
                    <select
                      className="cm-currency-select"
                      value={evCurrency}
                      onChange={e => setEvCurrency(e.target.value)}
                      aria-label="Currency"
                    >
                      <option value="NGN">₦ NGN</option>
                      <option value="USD">$ USD</option>
                      <option value="GBP">£ GBP</option>
                      <option value="EUR">€ EUR</option>
                    </select>
                    <input
                      className="cm-input cm-currency-amount"
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Amount (leave blank if free)"
                      value={evAdmission}
                      onChange={e => setEvAdmission(e.target.value)}
                    />
                  </div>
                </div>
                <div className="cm-field">
                  <input
                    className="cm-input"
                    type="url"
                    placeholder="External ticket or RSVP link…"
                    value={evTicketUrl}
                    onChange={e => setEvTicketUrl(e.target.value)}
                  />
                </div>
              </div>
              <div className="cm-field">
                <label className="cm-label">Manage RSVP/Ticket</label>
                <div className="cm-review-pills">
                  <button
                    type="button"
                    className={`cm-pill${evRsvpEnabled ? " cm-pill--active" : ""}`}
                    onClick={() => setEvRsvpEnabled(true)}
                  >Yes</button>
                  <button
                    type="button"
                    className={`cm-pill${!evRsvpEnabled ? " cm-pill--active" : ""}`}
                    onClick={() => { setEvRsvpEnabled(false); setEvCapacity(""); setEvRsvpPrice(""); }}
                  >No</button>
                </div>
              </div>
              {evRsvpEnabled && (
                <div className="cm-field">
                  <input
                    className="cm-input"
                    type="number"
                    min="1"
                    placeholder="Max attendees…"
                    value={evCapacity}
                    onChange={e => setEvCapacity(e.target.value)}
                  />
                </div>
              )}
              {evRsvpEnabled && (session?.user as any)?.tier === "patron" && (
                <div className="cm-field">
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <select
                      className="cm-input"
                      style={{ width: "90px", flexShrink: 0 }}
                      value={evCurrency}
                      onChange={e => setEvCurrency(e.target.value)}
                    >
                      <option value="NGN">₦ NGN</option>
                      <option value="USD">$ USD</option>
                      <option value="GBP">£ GBP</option>
                      <option value="EUR">€ EUR</option>
                    </select>
                    <input
                      className="cm-input"
                      type="number"
                      min="1"
                      placeholder="Amount…"
                      value={evRsvpPrice}
                      onChange={e => setEvRsvpPrice(e.target.value)}
                      style={{ flex: 1 }}
                    />
                  </div>
                  <p className="cm-label-opt" style={{ marginTop: "4px" }}>Platform takes 20% commission. Payouts processed manually.</p>
                </div>
              )}
              {!editItem && (
                <div className="cm-field">
                  <label className="cm-label">Cover banner <span className="cm-label-opt">(optional, up to 10)</span></label>
                  <MultiImageUpload gallery={gallery} onUpload={handleGalleryImageUpload} onRemove={removeGalleryImage} />
                </div>
              )}
            </>
          )}
          </>)}
        </div>

        {/* Profile completeness prompt */}
        {profilePrompt && (
          <div style={{
            padding: "0.6rem 1rem",
            background: "rgba(122,36,28,0.05)",
            borderTop: "1px solid rgba(122,36,28,0.2)",
            fontSize: "0.8rem",
            color: "var(--ink-soft, #5a5248)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}>
            <span>Add a name and photo to your profile to post.</span>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
              <a href="/member/settings/profile" style={{ color: "var(--ochre, #7a241c)", fontWeight: 700, textDecoration: "none", fontSize: "0.77rem" }}>
                Complete profile →
              </a>
              <button
                type="button"
                onClick={() => setProfilePrompt(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--mute, #bbb)", fontSize: "0.9rem", lineHeight: 1, padding: "0 2px" }}
                aria-label="Dismiss"
              >×</button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="cm-footer">
          <div className="cm-footer-left">
            {categories.length > 0 && (
              <div className="cm-hub-chips" aria-label="Auto-tagged hubs">
                {categories.map(c => (
                  <span key={c} className="cm-hub-chip">#{c}</span>
                ))}
              </div>
            )}
          </div>
          <div className="cm-footer-right">
            <button type="button" className="cm-cancel" onClick={handleClose}>Cancel</button>
            <button
              type="button"
              className="cm-submit"
              disabled={
                submitting || galleryUploading ||
                (!editItem && !hideTabs && !(
                  composerEntryType && composerEntry && composerIntent &&
                  (composerIntent !== "discuss" || !!discussContent.trim()) &&
                  (composerIntent !== "review"  || composerRating > 0) &&
                  (composerIntent !== "quote"   || !!quoteContent.trim())
                ))
              }
              onClick={handleSubmit}
            >
              {submitting
                ? (editItem ? "Saving…" : "Posting…")
                : editItem
                  ? "Save changes"
                  : (!hideTabs && composerIntent === "review")
                    ? "Post Review"
                    : (!hideTabs && composerIntent === "quote")
                      ? "Post Quote"
                      : "Post"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
