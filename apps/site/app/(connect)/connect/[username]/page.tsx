import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import ProfileTabs from "./ProfileTabs";
import ShareButton from "./ShareButton";
import FollowButton from "./FollowButton";
import BadgeShelf from "./BadgeShelf";
import CoverPhotoClient from "./CoverPhotoClient";
import AvatarClient from "./AvatarClient";
import BioClamped from "./BioClamped";
import "./profile.css";
import "@/app/pulse-layout.css";

const WP_URL = process.env.NEXT_PUBLIC_WP_URL ?? "https://cms.themoveee.com";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://themoveee.com";

interface Profile {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string;
  cover_photo_url: string;
  bio: string;
  city: string;
  country: string;
  occupation: string;
  tier: string;
  reputation: number;
  reputation_tier: string;
  badges: string[];
  interests: string[];
  joined: string;
  post_count: number;
  followers_count: number;
}

async function getProfile(username: string): Promise<Profile | null> {
  try {
    const res = await fetch(
      `${WP_URL}/wp-json/culture/v1/member/${encodeURIComponent(username)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const REP_TIER_LABELS: Record<string, string> = {
  member:                "Member",
  "culture-contributor": "Culture Contributor",
  "taste-maker":         "Taste Maker",
  "culture-authority":   "Culture Authority",
  "culture-icon":        "Culture Icon",
};

function formatJoined(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
}

export async function generateMetadata(
  { params }: { params: Promise<{ username: string }> }
): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) return { title: "Member not found" };

  const repLabel = REP_TIER_LABELS[profile.reputation_tier] ?? "Member";
  const description = profile.bio
    ? `${profile.bio} — ${repLabel} on Moveee.`
    : `${profile.display_name}'s profile on Moveee — ${repLabel}.`;

  return {
    title: profile.display_name,
    description,
    openGraph: {
      title: `${profile.display_name} | Moveee`,
      description,
      url: `${SITE_URL}/connect/${profile.username}`,
      images: profile.avatar_url ? [{ url: profile.avatar_url }] : [],
    },
    twitter: {
      card: "summary",
      title: `${profile.display_name} | Moveee`,
      description,
      images: profile.avatar_url ? [profile.avatar_url] : [],
    },
  };
}

export default async function PublicProfilePage(
  { params }: { params: Promise<{ username: string }> }
) {
  const { username } = await params;
  const [profile, session] = await Promise.all([
    getProfile(username),
    getServerSession(authOptions as any) as any,
  ]);
  if (!profile) notFound();

  const repLabel = REP_TIER_LABELS[profile.reputation_tier] ?? "Member";
  const locationParts = [profile.city, profile.country].filter(Boolean);
  const initial = (profile.display_name || profile.username || "?")
    .charAt(0).toUpperCase();
  const profileUrl = `${SITE_URL}/connect/${profile.username}`;
  const sessionUsername = session?.user?.username ?? session?.user?.name ?? null;
  const isOwnProfile = sessionUsername &&
    sessionUsername.toLowerCase() === profile.username.toLowerCase();

  // Use session tier as fallback when the WP meta hasn't been synced yet
  // (session tier is set at sign-in from the authoritative source).
  const sessionTier = (session?.user as any)?.tier ?? null;
  const effectiveTier = profile.tier !== "citizen" ? profile.tier : (isOwnProfile ? sessionTier ?? profile.tier : profile.tier);
  const isPatron = effectiveTier === "patron";
  const isLit = effectiveTier === "lit";

  return (
    <div>
      <div className="pulse-layout pulse-layout--feed">

        <main className="pulse-timeline">
          <div className="pulse-timeline-inner">

            {/* Hero card */}
            <article style={{
              background: "var(--paper, #f3ece0)",
              borderRadius: "var(--radius-xl, 12px)",
              border: "1px solid var(--rule, #e8e2d8)",
              overflow: "hidden",
              boxShadow: "0 1px 4px rgba(20,17,13,0.06)",
              margin: "1rem 1.25rem 0",
            }}>
              {/* Cover photo — compact 80px height */}
              <div style={{ position: "relative" }}>
                <CoverPhotoClient
                  initialCoverUrl={profile.cover_photo_url || null}
                  isOwnProfile={!!isOwnProfile}
                  coverHeight={80}
                />
                {profile.reputation_tier !== "member" && (
                  <span className="prf-cover-tier-badge">{repLabel}</span>
                )}
              </div>

              {/* Info section */}
              <div style={{ padding: "0 1.5rem 1.5rem" }}>
                {/* Row 1: avatar | name + handle + occupation | actions */}
                <div style={{
                  display: "flex", gap: "12px", alignItems: "flex-end",
                  marginTop: "-36px", marginBottom: "0.5rem",
                }}>
                  {/* Avatar */}
                  <AvatarClient
                    initialAvatarUrl={profile.avatar_url || null}
                    displayName={profile.display_name}
                    initial={initial}
                    isOwnProfile={!!isOwnProfile}
                  />

                  {/* Name + handle + occupation */}
                  <div style={{ flex: 1, minWidth: 0, paddingBottom: "4px" }}>
                    <div style={{ marginBottom: "0.2rem" }}>
                      <h1 style={{
                        display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap",
                        fontSize: "clamp(1.1rem, 2.5vw, 1.5rem)",
                        fontFamily: "var(--font-fraunces), serif",
                        fontWeight: 700, letterSpacing: "-0.02em",
                        color: "var(--ink)", margin: 0, lineHeight: 1.15,
                      }}>
                        {profile.display_name}
                        {isPatron && (
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: "4px",
                            background: "#fae4e1", color: "#c6452c",
                            border: "1px solid #f5bcb5",
                            fontSize: "10px", fontWeight: 700,
                            padding: "2px 8px", borderRadius: "9999px",
                            letterSpacing: "0.04em",
                            fontFamily: "var(--font-inter), 'Inter', sans-serif",
                            verticalAlign: "middle",
                          }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15 8l4.303-1.401a.5.5 0 0 1 .632.634L18.5 11.5l3.234 1.962a.5.5 0 0 1-.234.838L18 15l1.077 5.767a.5.5 0 0 1-.803.49L12 17.077l-6.274 4.18a.5.5 0 0 1-.803-.49L6 15l-3.5-1.7a.5.5 0 0 1-.234-.838L5.5 10.5 4.065 7.233a.5.5 0 0 1 .632-.634L9 8z"/></svg>
                            PRO
                          </span>
                        )}
                        {isLit && (
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: "4px",
                            background: "#f3eeff", color: "#6b3fa0",
                            border: "1px solid #d9c8f5",
                            fontSize: "10px", fontWeight: 700,
                            padding: "2px 8px", borderRadius: "9999px",
                            letterSpacing: "0.04em",
                            fontFamily: "var(--font-inter), 'Inter', sans-serif",
                            verticalAlign: "middle",
                          }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                            LIT
                          </span>
                        )}
                      </h1>
                    </div>
                    <p style={{
                      fontSize: "0.7rem",
                      color: "var(--mute, #7a6f5c)", margin: "0.15rem 0 0",
                      display: "flex", flexWrap: "wrap", gap: "0.25rem", alignItems: "center",
                      fontFamily: "var(--font-inter), 'Inter', sans-serif",
                      lineHeight: 1.4,
                    }}>
                      <span style={{ color: "var(--ochre, #7a241c)", fontWeight: 600 }}>@{profile.username}</span>
                      {locationParts.length > 0 && (
                        <><span style={{ opacity: 0.4 }}>•</span><span>{locationParts.join(", ")}</span></>
                      )}
                      {profile.occupation && (
                        <><span style={{ opacity: 0.4 }}>•</span><span>{profile.occupation}</span></>
                      )}
                    </p>
                  </div>

                  {/* Actions */}
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", paddingBottom: "4px", flexShrink: 0 }}>
                    {isOwnProfile ? (
                      <Link href="/member/settings" className="prf-follow-pill prf-follow-pill--edit">
                        Edit Profile
                      </Link>
                    ) : (
                      <FollowButton
                        username={profile.username}
                        initialFollowersCount={profile.followers_count}
                      />
                    )}
                    <ShareButton url={profileUrl} name={profile.display_name} />
                  </div>
                </div>

                {/* Row 2: badge shelf — full-width horizontal scroll */}
                <BadgeShelf badges={profile.badges} />

                {/* Bio — 2-line clamp with expand toggle */}
                {profile.bio && <BioClamped bio={profile.bio} />}

                {/* Stats strip — unified single bar */}
                <div className="prf-stats-strip">
                  {[
                    { label: "Points", value: profile.reputation.toLocaleString() },
                    { label: "Posts", value: profile.post_count.toString() },
                    { label: "Followers", value: profile.followers_count.toString() },
                    { label: "Joined", value: formatJoined(profile.joined) },
                  ].map(stat => (
                    <div key={stat.label} className="prf-stats-strip-cell">
                      <span className="prf-stats-label">{stat.label}</span>
                      <strong className="prf-stats-value">{stat.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* Tabbed content */}
            <div style={{ margin: "0 1.25rem" }}>
              <ProfileTabs profile={{
                id: profile.id,
                username: profile.username,
                display_name: profile.display_name,
                avatar_url: profile.avatar_url,
                tier: profile.tier,
                reputation: profile.reputation,
                reputation_tier: profile.reputation_tier,
              }} isOwnProfile={!!isOwnProfile} />
            </div>

          </div>
        </main>

        {/* Right rail */}
        <aside className="pulse-sidebar-right">
          <div style={{ padding: "1.25rem 1rem" }}>
            <div style={{
              background: "var(--paper, #fff)",
              border: "1px solid var(--rule, #e8e2d8)",
              borderRadius: "var(--radius-xl, 12px)",
              padding: "1rem 1.25rem",
              marginBottom: "1rem",
            }}>
              <p style={{
                color: "#7a6f5c", fontSize: "0.6rem", fontWeight: 700,
                letterSpacing: "0.15em", textTransform: "uppercase", margin: "0 0 0.65rem",
              }}>
                Profile
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <span style={{ color: "#7a6f5c" }}>Reputation</span>
                  <strong style={{ color: "#14110d" }}>{profile.reputation.toLocaleString()} pts</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <span style={{ color: "#7a6f5c" }}>Posts</span>
                  <strong style={{ color: "#14110d" }}>{profile.post_count}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <span style={{ color: "#7a6f5c" }}>Followers</span>
                  <strong style={{ color: "#14110d" }}>{profile.followers_count}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <span style={{ color: "#7a6f5c" }}>Tier</span>
                  <strong style={{ color: "#14110d" }}>{repLabel}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}>
                  <span style={{ color: "#7a6f5c" }}>Joined</span>
                  <strong style={{ color: "#14110d" }}>{formatJoined(profile.joined)}</strong>
                </div>
              </div>
            </div>

            <p style={{ margin: "1rem 0 0", fontSize: "0.68rem", color: "#7a6f5c", lineHeight: 1.7 }}>
              © {new Date().getFullYear()} The Moveee. All Rights Reserved.
              <br />
              <Link href="/terms" style={{ color: "#7a6f5c" }}>Terms</Link>
              {" · "}
              <Link href="/privacy" style={{ color: "#7a6f5c" }}>Privacy</Link>
              {" · "}
              <Link href="/contact" style={{ color: "#7a6f5c" }}>Contact</Link>
            </p>
          </div>
        </aside>

      </div>
    </div>
  );
}
