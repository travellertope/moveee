"use client";

import { useState } from "react";

export default function BioClamped({ bio }: { bio: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="prf-bio-clamped">
      <p className={`prf-bio-text${expanded ? "" : " prf-bio-text--clamped"}`}>{bio}</p>
      <button className="prf-bio-more" onClick={() => setExpanded(v => !v)}>
        {expanded ? "Less" : "More"}
      </button>
    </div>
  );
}
