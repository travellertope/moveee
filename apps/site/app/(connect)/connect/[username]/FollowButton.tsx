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
      <button
        onClick={toggleFollow}
        disabled={loading || !ready}
        className={`prf-follow-pill${isFollowing ? " prf-follow-pill--active" : ""}`}
      >
        {isFollowing && (
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="2 6 5 9 10 3" />
          </svg>
        )}
        {isFollowing ? "Following" : "Follow"}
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
