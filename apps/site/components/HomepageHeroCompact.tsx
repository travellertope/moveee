import Link from "next/link";

export interface MosaicEntry {
  title: string;
  typeKey: "film" | "music" | "book" | "place";
  typeLabel: string;
  creator: string | null;
  rating: number | null;
  slug: string;
  thumbnail: string | null;
}

const TILE_GRADIENT: Record<string, string> = {
  film:  "linear-gradient(135deg, #92400e 0%, #c2410c 50%, #0c0a09 100%)",
  music: "linear-gradient(135deg, #6b21a8 0%, #a21caf 50%, #0c0a09 100%)",
  book:  "linear-gradient(135deg, #065f46 0%, #0d9488 50%, #0c0a09 100%)",
  place: "linear-gradient(135deg, #0e7490 0%, #0f766e 50%, #0c0a09 100%)",
};

export default function HomepageHeroCompact({ mosaicItems }: { mosaicItems: MosaicEntry[] }) {
  const tiles = mosaicItems.slice(0, 4);

  return (
    <section className="hpv3-hero">
      <div className="wrap">
        <div className="hpv3-hero-card">
          {/* Left: headline + CTAs */}
          <div className="hpv3-hero-body">
            <h1 className="hpv3-hero-h1">
              Discover, review &amp; earn{" "}
              <em>rewards</em>{" "}
              for the culture you live.
            </h1>
            <p className="hpv3-hero-sub">
              The Moveee is your social culture discovery and diary. Earn redeemable rewards for
              engaging in the film, music, experiences, and books you enjoy.
            </p>
            <div className="hpv3-hero-ctas">
              <Link href="/feed" className="hpv3-btn-primary">
                Explore Feed
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
              </Link>
              <Link href="/magazine" className="hpv3-btn-secondary">
                Explore the magazine
              </Link>
            </div>
          </div>

          {/* Right: 2×2 mosaic */}
          <div className="hpv3-mosaic">
            {tiles.map((tile) => (
              <Link
                key={tile.slug}
                href={`/directory/${tile.slug}`}
                className="hpv3-mosaic-tile"
                style={{ background: TILE_GRADIENT[tile.typeKey] ?? TILE_GRADIENT.film }}
              >
                {/* Thumbnail image (covers the gradient) */}
                {tile.thumbnail && (
                  <img
                    className="hpv3-mosaic-tile-img"
                    src={tile.thumbnail}
                    alt={tile.title}
                    loading="lazy"
                  />
                )}
                {/* Dark gradient overlay over the photo */}
                {tile.thumbnail && <div className="hpv3-mosaic-tile-overlay" />}

                <span className="hpv3-tile-rating">
                  {tile.rating != null ? `★ ${tile.rating.toFixed(1)}` : ""}
                </span>
                <div className="hpv3-tile-bottom">
                  <div className="hpv3-tile-title">{tile.title}</div>
                  <div className="hpv3-tile-meta">
                    {tile.typeLabel}
                    {tile.creator ? ` · ${tile.creator}` : ""}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
