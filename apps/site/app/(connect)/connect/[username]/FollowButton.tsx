"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";

interface Props {
  username: string;
  initialFollowersCount: number;
}

export default function FollowButton({ username, initialFollowersCount }: Props) {
  const { data: session, status } = useSession();
  const [isFollowing, setIsFollowing] = useState(false);
  const [notifyPosts, setNotifyPosts] = useState(false);
  const [followersCount, setFollowersCount] = useState(initialFollowersCount);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  const isSelf = session?.user?.username === username;

  useEffect(() => {
    if (status !== "authenticated" || isSelf) {
      setReady(true);
      return;
    }
    fetch(`/api/connect/${encodeURIComponent(username)}/follow`)
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (data) {
          setIsFollowing(!!data.isFollowing);
          if (typeof data.followersCount === "number") setFollowersCount(data.followersCount);
        }
      })
      .finally(() => setReady(true));
  }, [username, status, isSelf]);

  if (status === "unauthenticated" || isSelf) return null;

  async function toggleFollow() {
    if (loading || !ready) return;
    setLoading(true);
    const action = isFollowing ? "unfollow" : "follow";
    try {
      const res = await fetch(`/api/connect/${encodeURIComponent(username)}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notify_posts: notifyPosts }),
      });
      const data = await res.json();
      if (res.ok) {
        setIsFollowing(!!data.isFollowing);
        if (typeof data.followersCount === "number") setFollowersCount(data.followersCount);
        if (!data.isFollowing) setNotifyPosts(false);
      }
    } finally {
      setLoading(false);
    }
  }

  async function toggleNotify() {
    const next = !notifyPosts;
    setNotifyPosts(next);
    await fetch(`/api/connect/${encodeURIComponent(username)}/follow`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notify_posts: next }),
    }).catch(() => {});
  }

  return (
    <div className="prf-follow-wrap">
      {/* Icon-only follow toggle — same 30×30 circle as bell/share, no layout shift */}
      <button
        onClick={toggleFollow}
        disabled={loading || !ready}
        className={`prf-icon-btn${isFollowing ? " prf-icon-btn--active" : ""}`}
        aria-label={isFollowing ? "Unfollow" : "Follow"}
        title={isFollowing ? "Following — click to unfollow" : "Follow"}
      >
        {isFollowing ? (
          /* Person-check: following state — filled */
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M9 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-7 8a7 7 0 0 1 14 0H2z"/>
            <polyline points="15.5 17 17.5 19 21.5 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        ) : (
          /* Person-add: not following state — outline */
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0z"/>
            <path d="M3 20a7 7 0 0 1 11.9-4.9"/>
            <line x1="19" y1="13" x2="19" y2="19"/>
            <line x1="16" y1="16" x2="22" y2="16"/>
          </svg>
        )}
      </button>
      {isFollowing && (
        <button
          onClick={toggleNotify}
          className={`prf-icon-btn${notifyPosts ? " prf-icon-btn--active" : ""}`}
          aria-label={notifyPosts ? "Turn off post notifications" : "Get notified when they post"}
          title={notifyPosts ? "Notifications on" : "Notifications off"}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill={notifyPosts ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
        </button>
      )}
    </div>
  );
}
