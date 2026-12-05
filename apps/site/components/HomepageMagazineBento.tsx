import Link from "next/link";

// 3 gradient backgrounds for the secondary bento cards (position 0, 1, 2)
const SEC_GRADIENTS = [
  "linear-gradient(to top right, #4c0519, #1c1917, rgba(120,53,15,0.4))",
  "linear-gradient(to top right, #1e1b4b, #0f172a, rgba(112,26,117,0.4))",
  "linear-gradient(to right, #022c22, #042f2e, rgba(22,78,99,0.5))",
];

function stripHtml(html: string): string {
  return html?.replace(/<[^>]+>/g, "").trim() ?? "";
}

interface BentoProps {
  coverStory: any;
  editorialStories: any[];
}

export default function HomepageMagazineBento({ coverStory, editorialStories }: BentoProps) {
  if (!coverStory && !editorialStories?.length) return null;

  const secondaryStories = (editorialStories ?? []).slice(0, 3);
  const leadImage = coverStory?.featuredImage?.node?.sourceUrl;
  const leadTitle = coverStory?.title ?? "";
  const leadDek = stripHtml(coverStory?.excerpt ?? "").slice(0, 160);
  const leadSlug = coverStory?.slug ?? "";
  const leadCat = coverStory?.categories?.nodes?.[0]?.name ?? "Magazine";

  return (
    <section className="hpv3-section">
      <div className="wrap">
        {/* Section header */}
        <div className="arc-hdr" style={{ marginBottom: 16 }}>
          <h2>From the Magazine</h2>
          <Link href="/magazine" className="arc-viewall">All issues →</Link>
        </div>

        <div className="hpv3-bento">
          {/* Lead card */}
          {coverStory && (
            <Link href={`/magazine/${leadSlug}`} className="hpv3-bento-lead">
              <div className="hpv3-bento-lead-bg">
                {leadImage && (
                  <img
                    src={leadImage}
                    alt={coverStory?.featuredImage?.node?.altText ?? leadTitle}
                    loading="lazy"
                  />
                )}
                {!leadImage && (
                  <div style={{ position: "absolute", inset: 0, background: "linear-gradient(135deg, #451a03, #0c0a09)" }} />
                )}
              </div>
              <div className="hpv3-bento-lead-body">
                <div className="hpv3-bento-lead-title">{leadTitle}</div>
                {leadDek && <p className="hpv3-bento-lead-dek">{leadDek}</p>}
              </div>
            </Link>
          )}

          {/* Secondary cards column */}
          {secondaryStories.length > 0 && (
            <div className="hpv3-bento-secondary">
              {secondaryStories.map((story, i) => {
                const title = story?.title ?? "";
                const dek = stripHtml(story?.excerpt ?? "").slice(0, 90);
                const slug = story?.slug ?? "";
                const isWide = i === 2;

                return (
                  <Link
                    key={story?.id ?? i}
                    href={`/magazine/${slug}`}
                    className={`hpv3-bento-sec${isWide ? " hpv3-bento-sec--wide" : ""}`}
                  >
                    <div
                      className="hpv3-bento-sec-bg"
                      style={{ background: SEC_GRADIENTS[i % SEC_GRADIENTS.length] }}
                    />
                    {!isWide && (
                      <div className="hpv3-bento-arrow-row" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="hpv3-bento-arrow-icon">
                          <path d="M7 17L17 7M17 7H7M17 7v10"/>
                        </svg>
                      </div>
                    )}
                    <div className="hpv3-bento-sec-body">
                      <div className="hpv3-bento-sec-title">{title}</div>
                      {dek && <div className="hpv3-bento-sec-dek">{dek}</div>}
                    </div>
                    {isWide && (
                      <span className="hpv3-bento-sec-cta" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12h14M12 5l7 7-7 7"/>
                        </svg>
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
