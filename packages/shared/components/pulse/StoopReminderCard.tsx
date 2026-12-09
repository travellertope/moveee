"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Users } from "lucide-react";

interface MyCluster {
  id: number;
  name: string;
  city?: string;
  meetingDay?: string;
  meetingTime?: string;
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export default function StoopReminderCard() {
  const [cluster, setCluster] = useState<MyCluster | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/cluster/my-clusters")
      .then((res) => (res.ok ? res.json() : { clusters: [] }))
      .then((data) => {
        if (cancelled) return;
        const today = DAY_NAMES[new Date().getDay()];
        const match = (data.clusters ?? []).find(
          (c: MyCluster) => (c.meetingDay ?? "").toLowerCase() === today
        );
        if (match) setCluster(match);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (!cluster) return null;

  return (
    <Link
      href={`/stoop/${cluster.id}`}
      style={{
        display: "block",
        background: "var(--paper)",
        border: "1px solid var(--rule)",
        borderRadius: "12px",
        boxShadow: "0px 1px 3px rgba(20,17,13,0.08), 0px 1px 2px rgba(20,17,13,0.04)",
        margin: "12px 16px",
        padding: "1rem 1.25rem",
        textDecoration: "none",
        position: "relative",
      }}
    >
      {/* Reminder badge — top right */}
      <span style={{
        position: "absolute",
        top: "0.85rem",
        right: "1rem",
        display: "flex",
        alignItems: "center",
        gap: "4px",
        background: "var(--ochre, #7a241c)",
        color: "#fff",
        fontSize: "0.65rem",
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        padding: "2px 7px 2px 5px",
        borderRadius: "9999px",
        lineHeight: 1.5,
      }}>
        <Bell size={9} strokeWidth={2.5} />
        Reminder
      </span>

      {/* Body row */}
      <div style={{ display: "flex", alignItems: "center", gap: "0.9rem", paddingRight: "5.5rem" }}>
        {/* Avatar icon */}
        <span style={{
          flexShrink: 0,
          width: 44,
          height: 44,
          borderRadius: "50%",
          background: "color-mix(in srgb, var(--ochre, #7a241c) 12%, transparent)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--ochre, #7a241c)",
        }}>
          <Users size={20} strokeWidth={1.75} />
        </span>

        {/* Text + CTA */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            margin: 0,
            fontFamily: "var(--font-serif, 'Fraunces', serif)",
            fontWeight: 700,
            fontSize: "0.95rem",
            color: "var(--ink, #14110d)",
            lineHeight: 1.3,
          }}>
            {cluster.name} meets today{cluster.meetingTime ? ` at ${cluster.meetingTime}` : ""}
          </p>
          <p style={{
            margin: "0.25rem 0 0",
            fontSize: "0.8rem",
            color: "var(--mute, #7a7060)",
          }}>
            Check in when you arrive.
          </p>
        </div>

        {/* View link */}
        <span style={{
          flexShrink: 0,
          fontFamily: "var(--font-sans, 'DM Sans', sans-serif)",
          fontSize: "0.85rem",
          fontWeight: 700,
          color: "var(--ochre, #7a241c)",
          whiteSpace: "nowrap",
        }}>
          View →
        </span>
      </div>
    </Link>
  );
}
