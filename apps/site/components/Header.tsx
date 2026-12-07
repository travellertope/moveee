"use client";

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import SearchOverlay from "./SearchOverlay";
import SiteThemeToggle from "./SiteThemeToggle";
import { useCart } from "@/context/CartContext";

const CONNECT_URL = "https://themoveee.com";

interface FeaturedProduct {
  name: string;
  slug: string;
  price: string;
  image: string | null;
}

// Site-wide floating pill header (search · logo · cart · menu), rebuilt
// from mockups/web/moveee_homepage_wepresent_concept.html — transparent
// over a page's full-bleed dark hero (only the homepage has one), solid
// blurred pill everywhere else, auto-hides on scroll-down and returns
// near-instantly on scroll-up. Cart and the session-aware account state
// are preserved from the previous compact-header; the account state now
// lives entirely inside the full-screen menu overlay (no separate
// always-visible avatar/sign-in button) since the overlay already covers
// it. The language switcher and masthead ticker were dropped entirely
// per explicit product direction, not carried over anywhere.
const Header = () => {
  const { itemCount, openDrawer } = useCart();
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const active = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");
  // The Moveee Lifestyle (/lifestyle) is now its own standalone mini-site — own
  // masthead/ticker/nav and footer (ShopHeader.tsx/ShopFooter.tsx, rendered
  // from app/lifestyle/layout.tsx), same shape as The Moveee Literary below. The
  // sitewide floating pill has no role on any /lifestyle route at all anymore —
  // this used to only swap the wordmark and hand off to a shop-specific
  // search modal; both of those now live inside ShopHeader.tsx instead.
  const isLifestylePage = pathname === "/lifestyle" || pathname.startsWith("/lifestyle/");
  // /makers is now part of the same Moveee Lifestyle standalone mini-site as
  // /lifestyle itself (own header/footer via app/makers/layout.tsx mounting
  // ShopHeader/ShopFooter) — previously this route stayed on the sitewide
  // pill and only swapped its wordmark/logo for the Lifestyle one; that
  // swap is gone now that the sitewide pill never renders here at all.
  const isMakersPage = pathname === "/makers" || pathname.startsWith("/makers/");
  // The Moveee Literary is its own standalone mini-site with its own
  // masthead, section nav, and footer (LiteraryMasthead.tsx/LiteraryFooter.tsx,
  // rendered from app/literary/layout.tsx) — the sitewide floating pill has
  // no role there at all, unlike Makers which only swaps the wordmark.
  const isLiteraryPage = pathname === "/literary" || pathname.startsWith("/literary/");
  // The Moveee Commons is also its own standalone mini-site with its own
  // masthead/nav/footer (CommonsMasthead.tsx/CommonsFooter.tsx, rendered
  // from app/commons/layout.tsx) — same reasoning as Literary above.
  const isCommonsPage = pathname === "/commons" || pathname.startsWith("/commons/");
  // /stoop is a single-page marketing/explainer for the Stoop feature — its
  // own fixed nav (StoopMasthead.tsx, via app/stoop/layout.tsx) replaces the
  // sitewide pill here too, same reasoning as Literary/Commons above, just
  // for one page rather than a whole vertical.
  const isStoopLandingPage = pathname === "/stoop" || pathname.startsWith("/stoop/");
  // /origins is the Moveee Origins vertical — its own nav/footer are embedded
  // in the landing page and dashboard components (same standalone pattern as Stoop).
  const isOriginsPage = pathname === "/origins" || pathname.startsWith("/origins/");
  // All /newsletter pages (listing + reader) get their own full-width header;
  // hide the floating pill so each newsletter page owns its top edge.
  const isNewsletterReaderPage = pathname === "/newsletter" || pathname.startsWith("/newsletter/");

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [isSolid, setIsSolid] = useState(true);
  const [onDark, setOnDark] = useState(false);
  const [featuredProduct, setFeaturedProduct] = useState<FeaturedProduct | null>(null);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const user = session?.user as any;

  const handleSignOut = useCallback(async () => {
    try {
      await fetch("/api/auth/clear-cookies", { method: "POST" });
    } catch {
      // proceed with sign-out even if the cleanup call fails
    }
    signOut({ callbackUrl: "https://themoveee.com/" });
  }, []);

  // Scroll-driven show/hide + solid/transparent state. Re-scans for every
  // `[data-header-zone="dark"]` element on the current page each time the
  // route changes (not just `.hero-full` — any page's dark first section,
  // e.g. .ar-hero on an article, .sr-hero on a series landing page,
  // .sl-trust on /lifestyle, opts in the same way) and, on every scroll tick,
  // checks whether the header's own vertical position currently falls
  // inside ANY of them — so the header stays transparent (with light
  // logo/icon colours) for as long as it's floating over a dark zone,
  // wherever in the page that zone happens to sit, and picks up the
  // regular translucent-paper pill the instant it isn't. This replaces
  // the old binary "solid immediately on every non-homepage page" default
  // — a page with no dark zone at all still starts transparent, it just
  // never has a dark zone to render light-on-dark colours for.
  //
  // useLayoutEffect, not useEffect: the latter fires *after* the browser
  // has already painted the mount-time render (solid/dark-text, per the
  // useState defaults below) — so on the homepage the very first frame a
  // visitor sees was always the wrong one, corrected a tick later. That
  // read as "stuck solid" more often than not, since a visible correction
  // one frame in is easy to miss but a wrong *first* paint isn't.
  // useLayoutEffect runs synchronously after the DOM is hydrated but
  // before the browser paints anything, so `update()`'s result is what
  // actually gets painted first — no flash, no fix-up frame.
  useLayoutEffect(() => {
    let lastY = window.scrollY;
    let raf: number | null = null;

    // Viewport-relative (getBoundingClientRect), not offsetTop/scrollY
    // arithmetic — offsetTop is measured against the nearest *positioned*
    // ancestor (not the document), so a page whose dark-hero section sits
    // inside its own `position: relative` wrapper (e.g. `/magazine/*`'s
    // `.mg-page-white`) could measure a stale/off-by-wrapper offsetTop and
    // never resolve to "dark" at all — this bit inner-page heroes (the
    // homepage's `.hero-full` has no such wrapper, so it worked there and
    // masked the bug). getBoundingClientRect() always reports the element's
    // *current* position relative to the viewport regardless of how many
    // positioned ancestors sit between it and the document, so this can't
    // drift the same way. Re-queried on every call (cheap, and already
    // rAF-throttled below) rather than cached once at effect-mount time —
    // caching left a hydration race where the very first update() (called
    // synchronously below, before the DOM necessarily reflects the
    // just-hydrated page) could find zero zones and latch the header
    // solid/dark-text for the rest of the page's life.
    function inDarkZone(): boolean {
      const zones = Array.from(document.querySelectorAll<HTMLElement>('[data-header-zone="dark"]'));
      // Sample a band just below the header's own bottom edge (roughly
      // where the header pill actually sits) — the header counts as "on"
      // a zone once that zone's top has reached (or passed above) this
      // band and its bottom hasn't cleared it yet, same ~40/120px grace
      // the old scrollY-based check used.
      return zones.some((el) => {
        const rect = el.getBoundingClientRect();
        return rect.top <= 40 && rect.bottom > 160;
      });
    }

    function update() {
      const y = window.scrollY;
      const dark = inDarkZone();
      setOnDark(dark);
      setIsSolid(!dark);
      if (dark) {
        setIsHidden(false);
      } else if (y < lastY - 2) {
        setIsHidden(false);
      } else if (y > lastY + 6) {
        setIsHidden(true);
      }
      lastY = y;
    }

    update();
    // A second (and third) check shortly after mount — `update()` above
    // runs synchronously in the effect, which can land before the
    // browser has finished settling layout for content the server just
    // sent (web font swap, etc.), so `offsetTop`/`offsetHeight` on the
    // dark-zone element can occasionally still measure stale/zero at
    // that exact instant. That previously meant the homepage hero could
    // render with the solid pill on first paint and only correct itself
    // once a scroll/resize event happened to fire `update()` again. A
    // double-rAF re-check (plus `load`, for a slow image/font) closes
    // that gap without needing user interaction.
    const cleanupRafs: number[] = [];
    cleanupRafs.push(
      requestAnimationFrame(() => {
        cleanupRafs.push(requestAnimationFrame(update));
      })
    );
    window.addEventListener("load", update);
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        update();
        raf = null;
      });
    };
    const onResize = () => update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    // Also re-check whenever the page's own content changes shape — the
    // app has a root `app/loading.tsx`, which Next.js treats as a Suspense
    // fallback wrapping every routed page (including on a hard/fresh load,
    // via streaming SSR), not just client-side transitions. That fallback
    // has no `[data-header-zone="dark"]` element in it, so on any page
    // whose data fetch is slow enough to actually show it (e.g. an async
    // Server Component awaiting a WordPress fetch), the checks above can
    // all run and find zero dark zones *before* the real page — with its
    // dark hero — has streamed in and replaced the fallback. None of
    // scroll/resize/load fire when React swaps that Suspense boundary's
    // content, so the header was staying solid until the next scroll. A
    // rAF-throttled MutationObserver on the body catches that swap (and
    // any other async content change) the same way onScroll already
    // throttles scroll-triggered checks.
    let mutRaf: number | null = null;
    const observer = new MutationObserver(() => {
      if (mutRaf) return;
      mutRaf = requestAnimationFrame(() => {
        update();
        mutRaf = null;
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("load", update);
      cleanupRafs.forEach((id) => cancelAnimationFrame(id));
      observer.disconnect();
      if (mutRaf) cancelAnimationFrame(mutRaf);
    };
  }, [pathname]);

  // Close the mobile body-scroll lock + fetch a fresh featured product
  // each time the menu opens (mirrors the mockup's shuffle-on-open, but
  // against the real API instead of a static pool).
  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", menuOpen);
    document.body.style.overflow = menuOpen || searchOpen ? "hidden" : "";
    if (menuOpen) {
      setFeaturedLoading(true);
      fetch("/api/header/featured-product")
        .then((r) => r.json())
        .then((d) => setFeaturedProduct(d.product || null))
        .catch(() => setFeaturedProduct(null))
        .finally(() => setFeaturedLoading(false));
    }
  }, [menuOpen, searchOpen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") { setMenuOpen(false); setProfileOpen(false); }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Close the menu and profile popover on route change.
  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  // Close profile popover on click-outside.
  useEffect(() => {
    if (!profileOpen) return;
    function onClickOut(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOut);
    return () => document.removeEventListener("mousedown", onClickOut);
  }, [profileOpen]);

  const toolbarClass = [
    "site-toolbar",
    isHidden ? "is-hidden" : "",
    isSolid ? "is-solid" : "",
    onDark ? "is-on-dark" : "",
  ]
    .filter(Boolean)
    .join(" ");

  // The Moveee Literary and The Moveee Lifestyle (/lifestyle) both render their
  // own standalone masthead/nav/footer (see the comments above) — every
  // hook above still runs unconditionally (Rules of Hooks), only the
  // render is skipped.
  // The homepage has its own HomepageHeader rendered inline — the floating
  // pill has no role there.
  const isHomepage = pathname === "/";

  if (isHomepage || isLiteraryPage || isLifestylePage || isMakersPage || isCommonsPage || isStoopLandingPage || isNewsletterReaderPage || isOriginsPage) return null;

  return (
    <>
      <div className={toolbarClass}>
        <div className="toolbar-shell">
          <div className="toolbar-pill">
            <Link href="/" className="toolbar-logo">
              <img
                src={onDark ? "/logo-light.png" : "/logo-dark.png"}
                alt="Moveee"
                className="toolbar-logo-img"
              />
            </Link>

            <nav className="toolbar-nav" aria-label="Site navigation">
              <Link href="/magazine" className="toolbar-nav-link" data-active={active("/magazine") || undefined}>Magazine</Link>
              <Link href="/newsletter" className="toolbar-nav-link" data-active={active("/newsletter") || undefined}>Newsletter</Link>
              <Link href="/stoop" className="toolbar-nav-link" data-active={active("/stoop") || undefined}>Stoop</Link>
              <Link href="/lifestyle" className="toolbar-nav-link" data-active={active("/lifestyle") || undefined}>Lifestyle</Link>
            </nav>

            <div className="toolbar-icons">
              <SiteThemeToggle />

              <button className="toolbar-icon" aria-label="Search" onClick={() => setSearchOpen(true)}>
                <SearchIcon />
              </button>

              <button
                className="toolbar-icon"
                aria-label={itemCount > 0 ? `Cart — ${itemCount} item${itemCount !== 1 ? "s" : ""}` : "Cart"}
                onClick={openDrawer}
              >
                <CartIcon />
                {itemCount > 0 && <span className="toolbar-cart-badge">{itemCount > 9 ? "9+" : itemCount}</span>}
              </button>

              {/* Profile button + popover */}
              <div ref={profileRef} className="toolbar-profile-wrap">
                <button
                  className="toolbar-icon toolbar-icon--profile"
                  aria-label="Account"
                  aria-expanded={profileOpen}
                  onClick={() => setProfileOpen((v) => !v)}
                >
                  {status === "authenticated" && user ? (
                    user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name ?? "avatar"} className="toolbar-avatar-img" />
                    ) : (
                      <span className="toolbar-avatar-initial">
                        {(user.name || user.username || "M").charAt(0).toUpperCase()}
                      </span>
                    )
                  ) : (
                    <PersonIcon />
                  )}
                </button>

                {profileOpen && status !== "loading" && (
                  <div className="toolbar-profile-popover" role="dialog" aria-label="Account menu">
                    {status === "authenticated" && user ? (
                      <div className="tpp-logged">
                        <div className="tpp-id">
                          {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt="" className="tpp-avatar" />
                          ) : (
                            <span className="tpp-avatar tpp-avatar--initial">
                              {(user.name || user.username || "M").charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <div className="tpp-name">{user.displayName || user.name}</div>
                            <div className="tpp-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                          </div>
                        </div>
                        <div className="tpp-links">
                          <a href={`${CONNECT_URL}/member`}>My Dashboard</a>
                          <a href={`${CONNECT_URL}/feed`}>Feed</a>
                          <a href={`${CONNECT_URL}/member/wallet`}>Wallet</a>
                          <a href={`${CONNECT_URL}/member/settings`}>Settings</a>
                          <button className="tpp-signout" onClick={() => { setProfileOpen(false); handleSignOut(); }}>Sign Out</button>
                        </div>
                      </div>
                    ) : (
                      <div className="tpp-guest">
                        <p className="tpp-guest-copy">Join Moveee to post, earn Culture Credits, and unlock Pro perks.</p>
                        <button
                          type="button"
                          className="tpp-btn tpp-btn--primary"
                          onClick={() => { setProfileOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                        >
                          Join →
                        </button>
                        <button
                          type="button"
                          className="tpp-btn"
                          onClick={() => { setProfileOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                        >
                          Sign in
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                className="toolbar-icon toolbar-icon--menu"
                aria-label="Menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MenuIcon open={menuOpen} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Full-screen menu overlay ── */}
      <div className={`menu-overlay${menuOpen ? " is-open" : ""}`}>
        <div className="menu-overlay-bar">
          <button className="toolbar-icon" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <CloseIcon />
          </button>
          <Link href="/" className="toolbar-logo" onClick={() => setMenuOpen(false)}>
            <img src="/logo-dark.png" alt="Moveee" className="toolbar-logo-img toolbar-logo-img--light" />
            <img src="/logo-light.png" alt="" aria-hidden="true" className="toolbar-logo-img toolbar-logo-img--dark" />
          </Link>
          <span />
        </div>

        <div className="menu-overlay-body">
          <div className="menu-grid">
            {/* Nav */}
            <div className="menu-nav-col">
              <nav className="menu-nav-list">
                <a href={CONNECT_URL}>Feed</a>
                <Link href="/stoop" data-active={active("/stoop") || undefined}>Stoop</Link>
                <Link href="/magazine" data-active={active("/magazine") || undefined}>Magazine</Link>
                <Link href="/literary" data-active={active("/literary") || undefined}>Literary</Link>
                <Link href="/origins" data-active={active("/origins") || undefined}>Origins</Link>
                <Link href="/lifestyle" data-active={active("/lifestyle") || undefined}>Lifestyle</Link>
              </nav>
            </div>

            {/* Account */}
            <div className="menu-account-col">
              {status === "authenticated" && user ? (
                <div className="menu-account-card">
                  <div className="menu-account-id">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name ?? "avatar"} className="menu-account-avatar" />
                    ) : (
                      <span className="menu-account-avatar menu-account-avatar--initial">
                        {(user.name || user.username || "M").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <div className="menu-account-name">{user.displayName || user.name}</div>
                      <div className="menu-account-tier">{user.tier === "patron" ? "Moveee Pro" : "Moveee Citizen"}</div>
                    </div>
                  </div>
                  <div className="menu-account-links">
                    <a href={`${CONNECT_URL}/member`}>My Dashboard</a>
                    <a href={`${CONNECT_URL}/feed`}>Feed</a>
                    <a href={`${CONNECT_URL}/member/wallet`}>Wallet</a>
                    <a href={`${CONNECT_URL}/member/settings`}>Settings</a>
                    <button className="danger" onClick={handleSignOut}>Sign Out</button>
                  </div>
                </div>
              ) : status === "unauthenticated" ? (
                <div className="menu-account-card menu-account-card--guest">
                  <p className="menu-account-guest-copy">Join Moveee to post, earn Culture Credits, and unlock Pro perks.</p>
                  <button
                    type="button"
                    className="menu-guest-btn menu-guest-btn--primary"
                    onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                  >
                    Join →
                  </button>
                  <button
                    type="button"
                    className="menu-guest-btn"
                    onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event("open-auth-modal")); }}
                  >
                    Sign in
                  </button>
                </div>
              ) : (
                <div className="menu-account-card menu-account-card--loading" />
              )}
            </div>

            {/* Featured product — horizontal strip on mobile, vertical card on desktop */}
            <div className="menu-feature-col">
              {featuredLoading ? (
                <div className="menu-feature-card menu-feature-card--loading" />
              ) : featuredProduct ? (
                <Link href={`/lifestyle/${featuredProduct.slug}`} className="menu-feature-card" onClick={() => setMenuOpen(false)}>
                  <div className="menu-feature-photo">
                    {featuredProduct.image && <img src={featuredProduct.image} alt={featuredProduct.name} loading="lazy" decoding="async" />}
                  </div>
                  <div className="menu-feature-info">
                    <p className="menu-feature-title">{featuredProduct.name}</p>
                    {featuredProduct.price && (
                      <div
                        className="menu-feature-price"
                        dangerouslySetInnerHTML={{ __html: featuredProduct.price }}
                      />
                    )}
                  </div>
                  <span className="menu-feature-cta">Shop →</span>
                </Link>
              ) : (
                <Link href="/lifestyle" className="menu-feature-card menu-feature-card--fallback" onClick={() => setMenuOpen(false)}>
                  <div className="menu-feature-info">
                    <p className="menu-feature-title">Visit The Moveee Lifestyle</p>
                  </div>
                  <span className="menu-feature-cta">Browse →</span>
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="menu-overlay-foot">Best in Culture</div>
      </div>

      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

function PersonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="5.5" r="2.75" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.5 14c0-2.76 2.46-5 5.5-5s5.5 2.24 5.5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path
        d="M2 4h1.6l1 8.4a1.2 1.2 0 001.2 1.1h6.4a1.2 1.2 0 001.2-1L14.6 6H4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="15" r="1" fill="currentColor" />
      <circle cx="12" cy="15" r="1" fill="currentColor" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform .3s" }}>
      <path d="M2 5h12M2 11h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export default Header;
