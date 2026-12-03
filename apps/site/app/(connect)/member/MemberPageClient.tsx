'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  KeyRound, X, Newspaper, Compass, LogOut,
  Star, Lock, ChevronDown, ChevronUp,
  MapPin, Calendar, Eye, Globe, MessageSquare,
  PenLine, BookOpen, Bookmark, TrendingUp, Lightbulb,
  Archive, BookMarked, Search, MessageCircle, Share2,
  DollarSign, Award, Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import MemberReferralCopy from '@/components/MemberReferralCopy';

const BADGE_ICONS: Record<string, LucideIcon> = {
  first_steps:             MapPin,
  regular:                 Calendar,
  culture_vulture:         Eye,
  explorer:                Compass,
  globetrotter:            Globe,
  commentator:             MessageSquare,
  century_club:            Star,
  wordsmith:               PenLine,
  librarian:               BookOpen,
  philosopher:             Bookmark,
  influencer:              TrendingUp,
  thought_leader:          Lightbulb,
  culture_archivist:       Archive,
  knowledge_keeper:        BookMarked,
  cultural_encyclopaedist: Search,
  cultural_specialist:     MessageCircle,
  deep_diver:              BookOpen,
  culture_liaison:         Share2,
};

const ALL_BADGES = [
  { slug: 'first_steps',             name: 'First Steps',              desc: 'Attended your first event' },
  { slug: 'regular',                 name: 'Regular',                  desc: 'Attended 5 events' },
  { slug: 'culture_vulture',         name: 'Culture Vulture',          desc: 'Attended 25 events' },
  { slug: 'explorer',                name: 'Explorer',                 desc: 'Events in 3 different cities' },
  { slug: 'globetrotter',            name: 'Globetrotter',             desc: 'Events in 10 different cities' },
  { slug: 'commentator',             name: 'Commentator',              desc: '10 newsletter comments' },
  { slug: 'century_club',            name: 'Century Club',             desc: 'Earned 100 points' },
  { slug: 'wordsmith',               name: 'Wordsmith',                desc: 'Shared your first quote' },
  { slug: 'librarian',               name: 'Librarian',                desc: 'Shared 10 quotes' },
  { slug: 'philosopher',             name: 'Philosopher',              desc: 'Shared 50 quotes' },
  { slug: 'influencer',              name: 'Influencer',               desc: 'Received 10 quote likes' },
  { slug: 'thought_leader',          name: 'Thought Leader',           desc: 'Received 100 quote likes' },
  { slug: 'culture_archivist',       name: 'Culture Archivist',        desc: 'Submitted your first directory entry' },
  { slug: 'knowledge_keeper',        name: 'Knowledge Keeper',         desc: 'Submitted 5 directory entries' },
  { slug: 'cultural_encyclopaedist', name: 'Cultural Encyclopaedist',  desc: 'Submitted 20 directory entries' },
  { slug: 'cultural_specialist',     name: 'Cultural Specialist',      desc: 'Left 10 comments on articles' },
  { slug: 'deep_diver',              name: 'Deep Diver',               desc: 'Read 10 magazine articles' },
  { slug: 'culture_liaison',         name: 'Culture Liaison',          desc: 'Shared 10 magazine articles' },
];

const EARN_ROWS: [string, string, string][] = [
  ['Post validated (5 reactions or 3 comments)', '+10 cr', '+5'],
  ['Place or Food Review validated',              '+15 cr', '+10'],
  ['Event RSVP',                                  '+1 cr',  '+5'],
  ['Event check-in',                              '+2 cr',  '+15'],
  ['Refer a member',                              '+3 cr',  '+25'],
  ['Newsletter comment',                          '+1 cr',  '+10'],
  ['Share a quote',                               '+1 cr',  '+10'],
  ['Quote liked by others',                       '—',      '+1'],
  ['Read a magazine article',                     '+1 cr',  '+5'],
  ['Share a magazine article',                    '+1 cr',  '+5'],
  ['Directory entry submitted',                   '+2 cr',  '+15'],
  ['Game completed',                              '+1 cr',  '+5'],
];

interface Props {
  userName: string;
  userEmail: string;
  username?: string;
  isPatron: boolean;
  hasPasskey: boolean;
  creditsEscrowed: number;
  liveCredits: number;
  liveReputation: number;
  liveReputationTier: string;
  liveDailyCreditsRemaining: number;
  liveBadges: string[];
  referralCount: number;
  referralUrl: string | null;
}

export default function MemberPageClient({
  userName,
  userEmail,
  username,
  isPatron,
  hasPasskey,
  creditsEscrowed,
  liveCredits,
  liveReputation,
  liveReputationTier,
  liveDailyCreditsRemaining,
  liveBadges,
  referralCount,
  referralUrl,
}: Props) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [activeTab, setActiveTab] = useState<'achievements' | 'earn'>('achievements');
  const [showAllBadges, setShowAllBadges] = useState(false);

  const initials = userName
    ? userName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : (userEmail?.[0] ?? '?').toUpperCase();

  const sortedBadges = [...ALL_BADGES].sort((a, b) => {
    const aE = liveBadges.includes(a.slug) ? 0 : 1;
    const bE = liveBadges.includes(b.slug) ? 0 : 1;
    return aE - bE;
  });
  const visibleBadges = showAllBadges ? sortedBadges : sortedBadges.slice(0, 6);
  const earnedCount = liveBadges.length;

  return (
    <div className="mb-page">

      {/* ── Passkey banner ── */}
      {!hasPasskey && !bannerDismissed && (
        <div className="mb-banner">
          <div className="mb-banner-inner">
            <div className="mb-banner-icon">
              <KeyRound size={17} strokeWidth={2} />
            </div>
            <div>
              <div className="mb-banner-title">Set up a passkey</div>
              <div className="mb-banner-desc">
                {creditsEscrowed > 0
                  ? `Unlock ${creditsEscrowed} held credits + faster sign‑in`
                  : 'Sign in faster with Face ID or Touch ID'}
              </div>
            </div>
          </div>
          <div className="mb-banner-actions">
            <Link href="/member/security" className="mb-banner-cta">Set up</Link>
            <button
              type="button"
              className="mb-banner-dismiss"
              onClick={() => setBannerDismissed(true)}
              aria-label="Dismiss"
            >
              <X size={15} strokeWidth={2} />
            </button>
          </div>
        </div>
      )}

      {/* ── Membership card + stat cells bento ── */}
      <div className="mb-bento-top">
        <div className="mb-membership-card">
          <div className="mb-membership-eyebrow">Moveee Member</div>
          <div className="mb-membership-avatar">{initials}</div>
          <div className="mb-membership-name">{userName || userEmail}</div>
          <div className="mb-membership-meta">
            <span className={`mb-tier-pill${isPatron ? ' mb-tier-pill--pro' : ''}`}>
              {isPatron ? 'Moveee Pro' : 'Moveee Citizen'}
            </span>
            {username && (
              <Link href={`/connect/${username}`} className="mb-membership-profile">
                View profile →
              </Link>
            )}
          </div>
        </div>

        <div className="mb-stat">
          <div className="mb-stat-head">
            <span className="mb-stat-label">Credits</span>
            <div className="mb-stat-icon mb-stat-icon--credits"><DollarSign size={14} strokeWidth={2} /></div>
          </div>
          <div className="mb-stat-value">{liveCredits}</div>
          <div className="mb-stat-sub">{liveDailyCreditsRemaining} left today</div>
        </div>

        <div className="mb-stat">
          <div className="mb-stat-head">
            <span className="mb-stat-label">Points</span>
            <div className="mb-stat-icon mb-stat-icon--points"><Star size={14} strokeWidth={2} /></div>
          </div>
          <div className="mb-stat-value">{liveReputation}</div>
          <div className="mb-stat-sub">{liveReputationTier.replace(/_/g, ' ')} tier</div>
        </div>

        <div className="mb-stat">
          <div className="mb-stat-head">
            <span className="mb-stat-label">Badges</span>
            <div className="mb-stat-icon mb-stat-icon--badges"><Award size={14} strokeWidth={2} /></div>
          </div>
          <div className="mb-stat-value">
            {earnedCount}<span className="mb-stat-total"> / {ALL_BADGES.length}</span>
          </div>
          <div className="mb-stat-sub">{Math.round(earnedCount / ALL_BADGES.length * 100)}% unlocked</div>
        </div>

        <div className="mb-stat">
          <div className="mb-stat-head">
            <span className="mb-stat-label">Referrals</span>
            <div className="mb-stat-icon mb-stat-icon--referrals"><Users size={14} strokeWidth={2} /></div>
          </div>
          <div className="mb-stat-value">{referralCount}</div>
          <div className="mb-stat-sub">{referralCount === 0 ? 'Invite friends' : `${referralCount} joined`}</div>
        </div>
      </div>

      {/* ── Main split: hub (left) + sidebar (right) ── */}
      <div className="mb-main-split">

      {/* ── Achievements + Earn hub ── */}
      <div className="mb-card">
        <div className="mb-tab-bar">
          <button
            type="button"
            className={`mb-tab${activeTab === 'achievements' ? ' mb-tab--active' : ''}`}
            onClick={() => setActiveTab('achievements')}
          >
            Achievements
            <span className="mb-tab-count">{earnedCount}/{ALL_BADGES.length}</span>
          </button>
          <button
            type="button"
            className={`mb-tab${activeTab === 'earn' ? ' mb-tab--active' : ''}`}
            onClick={() => setActiveTab('earn')}
          >
            How to Earn
          </button>
        </div>

        {activeTab === 'achievements' && (
          <>
            <div className="mb-badges-grid">
              {visibleBadges.map((badge) => {
                const earned = liveBadges.includes(badge.slug);
                const Icon = BADGE_ICONS[badge.slug] ?? Star;
                return (
                  <div
                    key={badge.slug}
                    className={`mb-badge${earned ? ' mb-badge--earned' : ' mb-badge--locked'}`}
                  >
                    <div className="mb-badge-icon">
                      {earned
                        ? <Icon size={16} strokeWidth={2} />
                        : <Lock size={13} strokeWidth={2} />}
                    </div>
                    <div className="mb-badge-body">
                      <div className="mb-badge-name">{badge.name}</div>
                      <div className="mb-badge-desc">{badge.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            {ALL_BADGES.length > 6 && (
              <button
                type="button"
                className="mb-show-more"
                onClick={() => setShowAllBadges((v) => !v)}
              >
                {showAllBadges
                  ? <><ChevronUp size={13} />Show fewer</>
                  : <><ChevronDown size={13} />Show all {ALL_BADGES.length} badges</>}
              </button>
            )}
          </>
        )}

        {activeTab === 'earn' && (
          <div className="mb-earn-list">
            <p className="mb-earn-intro">
              Credits are spendable (capped at 50/day). Points are permanent and unlock status tiers.
            </p>
            <div className="mb-earn-header">
              <span>Action</span>
              <span>Credits</span>
              <span>Points</span>
            </div>
            {EARN_ROWS.map(([action, cr, rep]) => (
              <div key={action} className="mb-earn-row">
                <span>{action}</span>
                <span className="mb-earn-cr">{cr}</span>
                <span className="mb-earn-pt">{rep}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      </div>{/* end hub card */}

      {/* ── Sidebar: upgrade + referral + quick links ── */}
      <div className="mb-sidebar">

        {/* Pro upgrade — citizens only */}
        {!isPatron && (
          <div className="mb-card mb-card--upgrade">
            <div className="mb-upgrade-label">Upgrade to Moveee Pro</div>
            <h3 className="mb-upgrade-title">Unlock the full experience.</h3>
            <div className="mb-upgrade-perks">
              <div className="mb-upgrade-perk">
                <span>Pro badge on your Pulse posts</span>
              </div>
              <div className="mb-upgrade-perk">
                <span>Exclusive gated content &amp; editorials</span>
              </div>
              <div className="mb-upgrade-perk">
                <span>10% Moveee Shop discount</span>
              </div>
              <div className="mb-upgrade-perk">
                <span>Early access to new features</span>
              </div>
            </div>
            <Link href="/connect/membership" className="mb-upgrade-btn">
              Become a Moveee Pro
            </Link>
          </div>
        )}

        {/* Referral */}
        {referralUrl && (
          <div className="mb-card">
            <div className="mb-card-label">Invite a Friend</div>
            <p className="mb-card-desc">
              Earn +3 credits and +25 points for every member who joins with your link.
            </p>
            <MemberReferralCopy url={referralUrl} />
            {referralCount > 0 && (
              <div className="mb-referral-count">
                {referralCount} successful referral{referralCount !== 1 ? 's' : ''}{' — '}
                <Link href="/member/referrals" className="mb-link-inline">View details →</Link>
              </div>
            )}
          </div>
        )}

        {/* Quick links */}
        <div className="mb-links-row">
          <Link href="https://themoveee.com/newsletter" className="mb-links-item">
            <Newspaper size={18} strokeWidth={1.5} />
            <span>Newsletters</span>
          </Link>
          <Link href="https://themoveee.com/magazine" className="mb-links-item">
            <BookOpen size={18} strokeWidth={1.5} />
            <span>Magazine</span>
          </Link>
          <Link href="/discover" className="mb-links-item">
            <Compass size={18} strokeWidth={1.5} />
            <span>Discover</span>
          </Link>
        </div>

      </div>{/* end sidebar */}

      </div>{/* end mb-main-split */}

      {/* ── Footer row ── */}
      <div className="mb-footer-row">
        <Link href="/member/settings" className="mb-footer-link">Settings</Link>
        <Link href="/api/auth/signout" className="mb-footer-signout">
          <LogOut size={13} strokeWidth={2} />
          Sign out
        </Link>
      </div>

    </div>
  );
}
