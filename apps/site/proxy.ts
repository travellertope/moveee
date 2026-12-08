import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { editionFromCountry, isValidRegionalSlug } from '@/lib/editions'

// Crawler UA patterns to rate-limit on edition pages (prevents cache bypass stampedes)
const CRAWLER_RE = /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit|twitterbot|linkedinbot|discordbot/i
const crawlerHits = new Map<string, { count: number; resetAt: number }>()
const CRAWLER_LIMIT = 10
const CRAWLER_WINDOW_MS = 60_000

/**
 * Moveee SEO Redirect Proxy
 *
 * Handles legacy WordPress permalinks (/%postname%/) and taxonomy
 * archives so old links from Google, social media, and backlinks
 * redirect to the correct Next.js routes with 301 permanent redirects.
 *
 * Also applies runtime redirects managed via WP Admin → Culture Community → Redirects.
 * Those take priority over the catch-all slug→magazine redirect below.
 */

// ── WP Admin redirect cache ───────────────────────────────────
const WP_REDIRECTS_URL = 'https://cms.themoveee.com/wp-json/culture/v1/redirects'
const WP_REDIRECT_TTL = 900_000 // 15 minutes

let _wpRedirects: Array<{ from: string; to: string; permanent: boolean }> = []
let _wpCacheUntil = 0
let _wpRefreshPromise: Promise<void> | null = null

async function getWPRedirects() {
  if (Date.now() < _wpCacheUntil) return _wpRedirects

  // Mutex: only one in-flight refresh; all other callers get stale data
  if (_wpRefreshPromise) {
    if (_wpRedirects.length > 0) return _wpRedirects
    await _wpRefreshPromise
    return _wpRedirects
  }

  _wpRefreshPromise = (async () => {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 5000)
      const res = await fetch(WP_REDIRECTS_URL, { signal: ctrl.signal })
      clearTimeout(timer)
      if (res.ok) {
        _wpRedirects = await res.json()
        _wpCacheUntil = Date.now() + WP_REDIRECT_TTL
      }
    } catch {
      // keep stale cache; retry after a short cooldown
      _wpCacheUntil = Date.now() + 60_000
    } finally {
      _wpRefreshPromise = null
    }
  })()

  if (_wpRedirects.length > 0) return _wpRedirects
  await _wpRefreshPromise
  return _wpRedirects
}

// Routes that exist (or will exist) in the Next.js app.
// Add to this set as you create new pages.
const APP_ROUTES = new Set([
  // Magazine (Site A)
  'app',
  'magazine',
  'literary',
  'commons',
  'journeys',
  'newsletter',
  'lifestyle',

  'makers',
  'author',
  'services',
  'stoop',
  'origins',
  'about',
  'contact',
  'privacy',
  'terms',
  'ai-use',
  'cookie-policy',
  'search',
  'api',
  'features',
  // Regional edition homepages
  'uk',
  'us',
  'africa',
  // Connect (Site B) — now merged onto themoveee.com
  'feed',
  'events',
  'community',
  'pulse',
  'directory',
  'quotes',
  'games',
  'member',
  'vendor',
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'account',
  'membership',
  'discover',
  'hub',
  'cluster',
  'log',
  'post',
  'r',
  'home',
])

// Alias redirects — old or alternative slugs that should map
// to their canonical Next.js route.
const ROUTE_ALIASES: Record<string, string> = {
  'tours': '/journeys',
  'connect': '/feed',
}

const EDITION_COOKIE = 'moveee-edition'
const EDITION_COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hostname = request.headers.get('host') ?? ''
  const { searchParams } = new URL(request.url)

  // connect.themoveee.com → themoveee.com/feed
  if (hostname === 'connect.themoveee.com') {
    return NextResponse.redirect('https://themoveee.com/feed', { status: 301 })
  }
  // Strip legacy WooCommerce currency param — creates duplicate URL variants
  if (searchParams.has('wmc-currency')) {
    const clean = new URL(request.url)
    clean.searchParams.delete('wmc-currency')
    return NextResponse.redirect(clean.toString(), { status: 301 })
  }

  // Set x-country cookie on every request so CurrencyProvider can read it client-side
  const country = request.headers.get('x-vercel-ip-country') || 'US'
  const setCountryCookie = (res: NextResponse) => {
    res.cookies.set('x-country', country, {
      path: '/',
      maxAge: 3600,
      sameSite: 'lax',
      httpOnly: false,
    })
    return res
  }

  // ── Edition routing ──────────────────────────────────────────
  // When a user visits a regional path (/uk, /us, /africa), lock cookie
  // and apply CDN cache headers + crawler rate limiting.
  const firstSeg = pathname.split('/')[1]
  if (isValidRegionalSlug(firstSeg)) {
    const ua = request.headers.get('user-agent') ?? ''
    if (CRAWLER_RE.test(ua)) {
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
      const key = `${ip}:${firstSeg}`
      const now = Date.now()
      const slot = crawlerHits.get(key)
      if (!slot || now > slot.resetAt) {
        crawlerHits.set(key, { count: 1, resetAt: now + CRAWLER_WINDOW_MS })
      } else {
        slot.count++
        if (slot.count > CRAWLER_LIMIT) {
          return new NextResponse('Too Many Requests', { status: 429, headers: { 'Retry-After': '60' } })
        }
      }
    }

    const saved = request.cookies.get(EDITION_COOKIE)?.value
    const res = saved !== firstSeg ? (() => {
      const r = NextResponse.next()
      r.cookies.set(EDITION_COOKIE, firstSeg, { path: '/', maxAge: EDITION_COOKIE_MAX_AGE })
      return r
    })() : NextResponse.next()

    // Tell Vercel CDN to cache edition pages and serve stale while revalidating.
    // Vary on RSC headers so HTML and RSC-payload responses are cached separately —
    // without this, a client-nav RSC payload can be served to a direct browser visit.
    res.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
    res.headers.set('Vary', 'RSC, Next-Router-State-Tree, Next-Router-Prefetch')
    return setCountryCookie(res)
  }

  // DISABLED: /magazine is now the editorial homepage (HomepageView), not an
  // edition archive — redirecting to /magazine/africa etc. would send visitors
  // to the old MagazineArchiveWrapper instead of the new homepage. Edition-aware
  // filtering on the homepage is handled via the moveee-edition cookie in
  // (magazine)/magazine/page.tsx itself, not here.
  //
  // if (pathname === '/magazine') {
  //   const saved = request.cookies.get(EDITION_COOKIE)?.value
  //   if (saved && isValidRegionalSlug(saved)) {
  //     return NextResponse.redirect(new URL(`${pathname}/${saved}`, request.url))
  //   }
  //   const geoCountry = request.headers.get('x-vercel-ip-country') ?? ''
  //   const edition = editionFromCountry(geoCountry)
  //   if (edition !== 'global') {
  //     const res = NextResponse.redirect(new URL(`${pathname}/${edition}`, request.url))
  //     res.cookies.set(EDITION_COOKIE, edition, { path: '/', maxAge: EDITION_COOKIE_MAX_AGE })
  //     return res
  //   }
  // }

  // TEMPORARILY DISABLED (see app/page.tsx): while /magazine is standing in
  // as the front page, we don't want UK/US/Africa visitors geo-redirected
  // away from "/" to the /uk /us /africa edition homepages (which still
  // render the old HomepageContent, not the magazine front page) — that
  // would defeat the point of the swap for most of the site's traffic.
  // Re-enable this block (restore the code below) at the same time the
  // homepage swap is reverted.
  //
  // if (pathname === '/') {
  //   const saved = request.cookies.get(EDITION_COOKIE)?.value
  //   if (saved && isValidRegionalSlug(saved)) {
  //     return NextResponse.redirect(new URL(`/${saved}`, request.url))
  //   }
  //   const country = request.headers.get('x-vercel-ip-country') ?? ''
  //   const edition = editionFromCountry(country)
  //   if (edition !== 'global') {
  //     const res = NextResponse.redirect(new URL(`/${edition}`, request.url))
  //     res.cookies.set(EDITION_COOKIE, edition, { path: '/', maxAge: EDITION_COOKIE_MAX_AGE })
  //     return res
  //   }
  // }

  // ── WP Admin redirect manager ────────────────────────────────
  // Skip for any path whose first segment is a known Next.js app route —
  // prevents the WP redirects manager from accidentally overriding live pages
  // (e.g. a stale /origins → /journeys rule breaking the Moveee Origins vertical).
  if (!APP_ROUTES.has(firstSeg.toLowerCase())) {
    const wpRedirects = await getWPRedirects()
    const wpMatch = wpRedirects.find((r) => r.from === pathname)
    if (wpMatch) {
      const status = wpMatch.permanent ? 308 : 307
      if (wpMatch.to.startsWith('http')) {
        return NextResponse.redirect(wpMatch.to, { status })
      }
      return NextResponse.redirect(new URL(wpMatch.to, request.url), { status })
    }
  }

  // ── /hub archive retired — individual hub pages still work ──
  if (pathname === '/hub' || pathname === '/hub/') {
    return NextResponse.redirect(new URL('/feed', request.url), 301)
  }

  // ── /journeys list retired → /origins (the unified Tours landing) ──
  // Individual tour detail pages (/journeys/[slug]) are kept working.
  if (pathname === '/journeys' || pathname === '/journeys/') {
    return NextResponse.redirect(new URL('/origins', request.url), { status: 301 })
  }

  // ── WordPress taxonomy archives ──────────────────────────────
  // /category/slug → /magazine?category=slug
  if (pathname.startsWith('/category/')) {
    const slug = pathname.replace('/category/', '').replace(/\/$/, '')
    return NextResponse.redirect(
      new URL(`/magazine?category=${slug}`, request.url),
      301
    )
  }

  // /tag/slug → /magazine
  if (pathname.startsWith('/tag/')) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }


  // /series/slug → /magazine (JetEngine taxonomy)
  if (pathname.startsWith('/series/')) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }

  // /country/slug → /magazine (JetEngine taxonomy)
  if (pathname.startsWith('/country/')) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }

  // /industry/slug → /magazine (JetEngine taxonomy)
  if (pathname.startsWith('/industry/')) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }

  // ── WordPress date archives ──────────────────────────────────
  // /2023/10/12/post-slug → /magazine/post-slug
  const datePostPattern = /^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/
  const datePostMatch = pathname.match(datePostPattern)
  if (datePostMatch) {
    return NextResponse.redirect(
      new URL(`/magazine/${datePostMatch[1]}`, request.url),
      301
    )
  }

  // /2023/10/post-slug → /magazine/post-slug
  const monthPostPattern = /^\/\d{4}\/\d{2}\/([^/]+)\/?$/
  const monthPostMatch = pathname.match(monthPostPattern)
  if (monthPostMatch && !/^\d+$/.test(monthPostMatch[1])) {
    return NextResponse.redirect(
      new URL(`/magazine/${monthPostMatch[1]}`, request.url),
      301
    )
  }

  // /2023/10 → /magazine (date archive)
  const monthArchivePattern = /^\/\d{4}\/\d{2}\/?$/
  if (monthArchivePattern.test(pathname)) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }

  // ── WordPress pagination ─────────────────────────────────────
  // /page/2 → /magazine
  if (pathname.startsWith('/page/')) {
    return NextResponse.redirect(new URL('/magazine', request.url), 301)
  }

  // ── WordPress admin → CMS subdomain ──────────────────────────
  if (pathname.startsWith('/wp-admin')) {
    return NextResponse.redirect(
      new URL(pathname, 'https://cms.themoveee.com'),
      302
    )
  }
  if (pathname === '/wp-login.php') {
    return NextResponse.redirect(
      new URL('/wp-login.php', 'https://cms.themoveee.com'),
      302
    )
  }

  // /connect (bare) → /feed
  // Note: /connect/* sub-paths (profiles at /connect/[username], etc.) must NOT
  // be redirected — they are real routes under app/(connect)/connect/.
  if (pathname === '/connect') {
    return NextResponse.redirect(new URL('/feed', request.url), { status: 301 })
  }

  // ── The Moveee Lifestyle renamed from /shop to /lifestyle (Sept 2026) —
  // preserve every already-indexed /shop/* URL (archive, product, category/
  // tag/brand, checkout, edit, shipping, order-confirmation) with a 301 to
  // its /lifestyle equivalent, not just the bare /shop path. This has to run
  // before ROUTE_ALIASES below, which only ever matches a single whole
  // path segment (no internal slashes), so it can't handle nested routes
  // like /shop/category/ceramics on its own. ──
  if (pathname === '/shop' || pathname.startsWith('/shop/')) {
    return NextResponse.redirect(
      new URL(pathname.replace(/^\/shop/, '/lifestyle'), request.url),
      301
    )
  }

  // ── Route aliases (e.g. /tours → /journeys) ──
  const cleanPath = pathname.replace(/^\/|\/$/g, '')
  const aliasTarget = ROUTE_ALIASES[cleanPath.toLowerCase()]
  if (aliasTarget) {
    return NextResponse.redirect(new URL(aliasTarget, request.url), 301)
  }

  // ── Root-level post slugs (/%postname%/) ─────────────────────
  // This is the old WordPress permalink structure.
  // Only redirect single-segment paths that don't match known app routes.
  // Excludes anything with a file extension (logo-dark.png, og-fallback.png,
  // the Google site-verification .html file, etc.) — a public/ static asset
  // has a "." in its single path segment same as a real slug never does, and
  // was previously being caught by this same catch-all and redirected to a
  // nonexistent /magazine/<filename>, breaking every root-level static file
  // (discovered via the new logo images silently 301-ing to /magazine/...).
  const looksLikeStaticFile = /\.[a-z0-9]+$/i.test(cleanPath)
  if (cleanPath && !cleanPath.includes('/') && !looksLikeStaticFile && !APP_ROUTES.has(cleanPath.toLowerCase())) {
    return NextResponse.redirect(
      new URL(`/magazine/${cleanPath}`, request.url),
      301
    )
  }

  return setCountryCookie(NextResponse.next())
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
}
