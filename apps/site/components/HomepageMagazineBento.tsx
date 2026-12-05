import Link from "next/link";
import { decodeHtml } from "@/lib/decode-html";

const SEC_GRADIENTS = [
  "linear-gradient(135deg, #881337 0%, #450a0a 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #064e3b 0%, #0d9488 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #92400e 0%, #c2410c 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #0e7490 0%, #0f766e 50%, #0c0a09 100%)",
  "linear-gradient(135deg, #3b0764 0%, #7e22ce 50%, #0c0a09 100%)",
];

interface BentoProps {
  coverStory: any;
  editorialStories: any[];
}

export default function HomepageMagazineBento({ coverStory, editorialStories }: BentoProps) {
  if (!coverStory && !editorialStories?.length) return null;

  const secondaryStories = (editorialStories ?? []).slice(0, 6);
  const leadImage = coverStory?.featuredImage?.node?.sourceUrl;
  const leadTitle = decodeHtml(coverStory?.title ?? "");
  const leadDek = decodeHtml(coverStory?.excerpt ?? "").slice(0, 160);
  const leadSlug = coverStory?.slug ?? "";
  const leadCat = coverStory?.categories?.nodes?.[0]?.name ?? "Magazine";

  return (
    <section className="hpv3-section">
      <div className="wrap">
        <div className="arc-hdr" style={{ marginBottom: 16 }}>
          <span className="hpv3-sec-title">From the Magazine</span>
          <Link href="/magazine" className="arc-viewall">All issues →</Link>
        </div>

        <div className="hpv3-bento">
          {/* Cover story — big left card */}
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
                <span className="hpv3-bento-kicker">{leadCat}</span>
                <div className="hpv3-bento-lead-title">{leadTitle}</div>
                {leadDek && <p className="hpv3-bento-lead-dek">{leadDek}</p>}
              </div>
            </Link>
          )}

          {/* 6 editorial cards — 3×2 desktop, 2×3 mobile */}
          {secondaryStories.length > 0 && (
            <div className="hpv3-bento-secondary">
              {secondaryStories.map((story, i) => {
                const title = decodeHtml(story?.title ?? "");
                const dek = decodeHtml(story?.excerpt ?? "").slice(0, 90);
                const slug = story?.slug ?? "";
                const image = story?.featuredImage?.node?.sourceUrl ?? null;

                return (
                  <Link
                    key={story?.id ?? i}
                    href={`/magazine/${slug}`}
                    className="hpv3-bento-sec"
                  >
                    <div
                      className="hpv3-bento-sec-bg"
                      style={!image ? { background: SEC_GRADIENTS[i % SEC_GRADIENTS.length] } : undefined}
                    >
                      {image && (
                        <img
                          src={image}
                          alt={story?.featuredImage?.node?.altText ?? title}
                          loading="lazy"
                          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      )}
                    </div>
                    <span className="hpv3-bento-arrow" aria-hidden="true">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7 17L17 7M17 7H7M17 7v10"/>
                      </svg>
                    </span>
                    <div className="hpv3-bento-sec-body">
                      <div className="hpv3-bento-sec-title">{title}</div>
                      {dek && <div className="hpv3-bento-sec-dek">{dek}</div>}
                    </div>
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
