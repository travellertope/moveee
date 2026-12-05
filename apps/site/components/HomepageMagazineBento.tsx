import Link from "next/link";
import { decodeHtml } from "@/lib/decode-html";

// 3 gradient backgrounds for the secondary bento cards (position 0, 1, 2)
const SEC_GRADIENTS = [
  "linear-gradient(135deg, #881337 0%, #450a0a 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #064e3b 0%, #0d9488 50%, #0c0a09 100%)",
];

interface BentoProps {
  coverStory: any;
  editorialStories: any[];
}

export default function HomepageMagazineBento({ coverStory, editorialStories }: BentoProps) {
  if (!coverStory && !editorialStories?.length) return null;

  // All stories: cover story first, then up to 5 editorial — fills the 3×2 grid
  const allStories = [
    coverStory,
    ...((editorialStories ?? []).slice(0, 5)),
  ].filter(Boolean).slice(0, 6);

  return (
    <section className="hpv3-section">
      <div className="wrap">
        {/* Section header */}
        <div className="arc-hdr" style={{ marginBottom: 16 }}>
          <h2>From the Magazine</h2>
          <Link href="/magazine" className="arc-viewall">All issues →</Link>
        </div>

        <div className="hpv3-bento">
          {allStories.map((story, i) => {
            const title = decodeHtml(story?.title ?? "");
            const dek = decodeHtml(story?.excerpt ?? "").slice(0, 100);
            const slug = story?.slug ?? "";
            const image = story?.featuredImage?.node?.sourceUrl ?? null;
            const cat = story?.categories?.nodes?.[0]?.name ?? "Magazine";
            const isLead = i === 0;

            return (
              <Link
                key={story?.id ?? i}
                href={`/magazine/${slug}`}
                className={`hpv3-bento-card${isLead ? " hpv3-bento-card--lead" : ""}`}
              >
                {/* Background */}
                <div
                  className="hpv3-bento-card-bg"
                  style={!image ? { background: i === 0 ? "linear-gradient(135deg, #451a03, #0c0a09)" : SEC_GRADIENTS[(i - 1) % SEC_GRADIENTS.length] } : undefined}
                >
                  {image && (
                    <img
                      src={image}
                      alt={story?.featuredImage?.node?.altText ?? title}
                      loading="lazy"
                    />
                  )}
                </div>
                {/* Arrow badge */}
                <span className="hpv3-bento-arrow" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M7 17L17 7M17 7H7M17 7v10"/>
                  </svg>
                </span>
                {/* Body */}
                <div className="hpv3-bento-card-body">
                  {isLead && <span className="hpv3-bento-kicker">{cat}</span>}
                  <div className="hpv3-bento-card-title">{title}</div>
                  {dek && <div className="hpv3-bento-card-dek">{dek}</div>}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
