"use client";

import { usePathname } from "next/navigation";
import Footer from "@/components/Footer";

// The newsletter reader page ([slug]) renders its own fixed-height, self-scrolling
// reading pane (see IssueReaderClient.tsx's `.rd-layout`) with its own sidebar/footer
// nav — the sitewide Footer doesn't fit that layout and was removed from it on request.
// Every other /newsletter/* route (the archive hub, edition hubs, unsubscribe, and the
// two static list slugs) keeps the sitewide Footer as normal.
const STATIC_NEWSLETTER_SEGMENTS = new Set([
  "uk",
  "us",
  "africa",
  "unsubscribe",
  "getmelit",
  "culture-drop",
]);

function isNewsletterReaderPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  return (
    parts.length === 2 &&
    parts[0] === "newsletter" &&
    !STATIC_NEWSLETTER_SEGMENTS.has(parts[1])
  );
}

// The Moveee Literary renders its own dark footer (LiteraryFooter.tsx, via
// app/literary/layout.tsx) — the sitewide footer has no role on any page
// under /literary, same reasoning as the newsletter reader's own footer above.
function isLiteraryPath(pathname: string): boolean {
  return pathname === "/literary" || pathname.startsWith("/literary/");
}

// The Moveee Commons renders its own footer (CommonsFooter.tsx, via
// app/commons/layout.tsx) — same reasoning as Literary above.
function isCommonsPath(pathname: string): boolean {
  return pathname === "/commons" || pathname.startsWith("/commons/");
}

// The Moveee Lifestyle (/lifestyle) is its own standalone mini-site with its own
// footer (ShopFooter.tsx, via app/lifestyle/layout.tsx) — same reasoning as
// Literary above. Every route under /lifestyle (archive, category/tag/brand,
// product detail, checkout, edit) shares this one layout. /makers now shares
// the same standalone chrome too (its own app/makers/layout.tsx mounting the
// identical ShopHeader/ShopFooter) — the maker profile pages are part of the
// Lifestyle identity, not ordinary editorial content.
function isLifestylePath(pathname: string): boolean {
  return (
    pathname === "/lifestyle" ||
    pathname.startsWith("/lifestyle/") ||
    pathname === "/makers" ||
    pathname.startsWith("/makers/")
  );
}

// /stoop renders its own footer (StoopFooter.tsx, via app/stoop/layout.tsx)
// — same reasoning as Literary/Commons/Lifestyle above, just for one page.
function isStoopPath(pathname: string): boolean {
  return pathname === "/stoop" || pathname.startsWith("/stoop/");
}

// /origins (Moveee Origins) has its own embedded nav and footer components
// — same reasoning as Stoop above.
function isOriginsPath(pathname: string): boolean {
  return pathname === "/origins" || pathname.startsWith("/origins/");
}

export default function ConditionalFooter() {
  const pathname = usePathname();
  if (
    pathname &&
    (isNewsletterReaderPath(pathname) ||
      isLiteraryPath(pathname) ||
      isLifestylePath(pathname) ||
      isCommonsPath(pathname) ||
      isStoopPath(pathname) ||
      isOriginsPath(pathname))
  )
    return null;
  return <Footer />;
}
