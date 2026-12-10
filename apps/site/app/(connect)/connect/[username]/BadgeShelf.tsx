"use client";

import { useState, useEffect, useRef } from "react";
import type { ReactNode } from "react";

const BADGE_LABELS: Record<string, string> = {
  first_steps: "First Steps", regular: "Regular", culture_vulture: "Culture Vulture",
  explorer: "Explorer", globetrotter: "Globetrotter",
  commentator: "Commentator", century_club: "Century Club",
  wordsmith: "Wordsmith", librarian: "Librarian", philosopher: "Philosopher",
  influencer: "Influencer", thought_leader: "Thought Leader",
  culture_archivist: "Culture Archivist", knowledge_keeper: "Knowledge Keeper",
  cultural_encyclopaedist: "Cultural Encyclopaedist",
  cultural_specialist: "Cultural Specialist", deep_diver: "Deep Diver",
  culture_liaison: "Culture Liaison",
  first_post: "First Post", prolific_poster: "Prolific Poster", century_scribe: "Century Scribe",
  conversationalist: "Conversationalist",
  food_critic: "Food Critic", culture_guide: "Culture Guide",
  itinerary_master: "Itinerary Master", poll_champion: "Poll Champion", gem_hunter: "Gem Hunter",
  connector: "Connector", super_connector: "Super Connector",
  profile_complete: "Profile Complete", directory_member: "In the Directory",
  newsletter_subscriber: "Newsletter Subscriber",
  monthly_member: "Monthly Member", veteran: "Veteran", annual_advocate: "Annual Advocate",
  rising_star: "Rising Star", taste_maker_badge: "Taste Maker", culture_authority_badge: "Culture Authority",
};

function Ico({ d, d2 }: { d: string; d2?: string }): ReactNode {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ flexShrink: 0 }}>
      <path d={d} />
      {d2 && <path d={d2} />}
    </svg>
  );
}

const BADGE_ICON: Record<string, ReactNode> = {
  first_steps:            <Ico d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zm0 0v9" />,
  regular:                <Ico d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  culture_vulture:        <Ico d="M17 3a4 4 0 0 1 4 4v2H3V7a4 4 0 0 1 4-4zm-5 18v-6m0 0a4 4 0 0 1 8 0v6M5 20v-6a4 4 0 0 1 8 0" />,
  explorer:               <Ico d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" d2="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z" />,
  globetrotter:           <Ico d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
  commentator:            <Ico d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  century_club:           <Ico d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
  wordsmith:              <Ico d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z" />,
  librarian:              <Ico d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" d2="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />,
  philosopher:            <Ico d="M9 18h6M12 22v-4m0-4a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />,
  influencer:             <Ico d="M23 6l-9.5 9.5-5-5L1 18M17 6h6v6" />,
  thought_leader:         <Ico d="M3 11l19-9-9 19-2-8-8-2z" />,
  culture_archivist:      <Ico d="M21 8v13H3V8m18-5H3v5h18zM10 12h4" />,
  knowledge_keeper:       <Ico d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" d2="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />,
  cultural_encyclopaedist:<Ico d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10" />,
  cultural_specialist:    <Ico d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
  deep_diver:             <Ico d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.35-4.35" />,
  culture_liaison:        <Ico d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />,
  first_post:             <Ico d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" />,
  prolific_poster:        <Ico d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />,
  century_scribe:         <Ico d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4z" />,
  conversationalist:      <Ico d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />,
  food_critic:            <Ico d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7" />,
  culture_guide:          <Ico d="M9 18h6M12 22v-4m0-4a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />,
  itinerary_master:       <Ico d="M3 7l6-4 6 4 6-4v14l-6 4-6-4-6 4zM9 3v14m6-10v14" />,
  poll_champion:          <Ico d="M18 20V10M12 20V4M6 20v-6" />,
  gem_hunter:             <Ico d="M6 3h12l4 6-10 13L2 9zM2 9h20M12 22V9" />,
  connector:              <Ico d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />,
  super_connector:        <Ico d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z" d2="M2 12h20M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z" />,
  profile_complete:       <Ico d="M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3" />,
  directory_member:       <Ico d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75M9 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" />,
  newsletter_subscriber:  <Ico d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zm18 2-10 7L2 6" />,
  monthly_member:         <Ico d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />,
  veteran:                <Ico d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  annual_advocate:        <Ico d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />,
  rising_star:            <Ico d="M23 6l-9.5 9.5-5-5L1 18M17 6h6v6" />,
  taste_maker_badge:      <Ico d="M2 20h20M5 16l3-9 4 5 4-5 3 9H5z" />,
  culture_authority_badge:<Ico d="M6 9H4a2 2 0 0 1 0-4h2V3h12v2h2a2 2 0 0 1 0 4h-2a6 6 0 0 1-12 0zM6 9a6 6 0 0 0 12 0M12 15v6M8 21h8" />,
};

const BADGE_DESCRIPTIONS: Record<string, string> = {
  first_steps: "Completed your first actions in the community",
  regular: "A regular, trusted community member",
  culture_vulture: "Deeply engaged with all things culture",
  explorer: "Explored a wide range of content and communities",
  globetrotter: "Connected with members across the globe",
  commentator: "Contributed hundreds of quality comments",
  century_club: "Reached 100 reputation points",
  wordsmith: "Known for articulate and compelling writing",
  librarian: "Curated and shared an impressive reading list",
  philosopher: "Shared profound takes and cultural insights",
  influencer: "Your posts inspire others to engage",
  thought_leader: "Recognised as a leading voice in discussions",
  culture_archivist: "Documented and preserved cultural moments",
  knowledge_keeper: "A keeper of cultural knowledge and history",
  cultural_encyclopaedist: "Encyclopaedic knowledge of culture",
  cultural_specialist: "Deep expertise in a cultural field",
  deep_diver: "Digs deep into topics with thorough research",
  culture_liaison: "Bridging communities through culture",
  first_post: "Published your very first community post",
  prolific_poster: "Consistently creating quality content",
  century_scribe: "Written over 100 community posts",
  conversationalist: "Sparks and sustains great conversations",
  food_critic: "Trusted voice on food and dining",
  culture_guide: "A go-to guide for cultural recommendations",
  itinerary_master: "Expert at crafting cultural itineraries",
  poll_champion: "Engages the community through great polls",
  gem_hunter: "Discovers hidden cultural gems",
  connector: "Brings people together in the community",
  super_connector: "A hub of connections across the platform",
  profile_complete: "Completed your full member profile",
  directory_member: "Listed in the Moveee directory",
  newsletter_subscriber: "A loyal Moveee newsletter reader",
  monthly_member: "A proud monthly Moveee member",
  veteran: "A long-standing member of the community",
  annual_advocate: "Supporting Moveee year after year",
  rising_star: "Rapidly growing influence and reputation",
  taste_maker_badge: "A taste maker whose opinion sets trends",
  culture_authority_badge: "The highest authority on culture",
};

type BadgeColor = "amber" | "blue" | "purple" | "emerald" | "rose" | "orange" | "indigo";

const BADGE_COLORS: Record<string, BadgeColor> = {
  first_steps: "amber", culture_vulture: "amber", globetrotter: "amber",
  gem_hunter: "amber", taste_maker_badge: "amber", culture_authority_badge: "amber",
  commentator: "blue", century_club: "blue", connector: "blue", super_connector: "blue",
  wordsmith: "purple", philosopher: "purple", culture_archivist: "purple",
  knowledge_keeper: "purple", cultural_encyclopaedist: "purple", deep_diver: "purple",
  regular: "emerald", explorer: "emerald", first_post: "emerald", prolific_poster: "emerald",
  century_scribe: "emerald", profile_complete: "emerald", monthly_member: "emerald",
  veteran: "emerald", annual_advocate: "emerald",
  food_critic: "rose", culture_guide: "rose", itinerary_master: "rose",
  poll_champion: "rose", cultural_specialist: "rose", culture_liaison: "rose",
  influencer: "orange", thought_leader: "orange", rising_star: "orange",
  newsletter_subscriber: "indigo", directory_member: "indigo",
  librarian: "indigo", conversationalist: "indigo",
};

export default function BadgeShelf({ badges }: { badges: string[] }) {
  const [activeBadge, setActiveBadge] = useState<string | null>(null);
  const shelfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeBadge) return;
    function handleOutsideClick(e: MouseEvent) {
      if (shelfRef.current && !shelfRef.current.contains(e.target as Node)) {
        setActiveBadge(null);
      }
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [activeBadge]);

  if (badges.length === 0) return null;

  return (
    <div className="prf-badge-shelf" ref={shelfRef}>
      {badges.map(badge => {
        const label = BADGE_LABELS[badge] ?? badge.replace(/_/g, " ");
        const icon = BADGE_ICON[badge] ?? <Ico d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />;
        const description = BADGE_DESCRIPTIONS[badge] ?? label;
        const color: BadgeColor = BADGE_COLORS[badge] ?? "blue";
        const isActive = activeBadge === badge;
        return (
          <div
            key={badge}
            className={`prf-badge-pill prf-badge-pill--${color}`}
            role="button"
            tabIndex={0}
            data-active={isActive ? "true" : undefined}
            onClick={() => setActiveBadge(isActive ? null : badge)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveBadge(isActive ? null : badge); } }}
          >
            <span className="prf-badge-pill-emoji">{icon}</span>
            <div className="prf-badge-pill-tooltip">
              <div className="prf-badge-tip-name">{label}</div>
              <div className="prf-badge-tip-desc">{description}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
