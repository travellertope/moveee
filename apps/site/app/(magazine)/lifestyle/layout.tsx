import ShopHeader from "@/components/ShopHeader";
import ShopFooter from "@/components/ShopFooter";
import MoveeeTopBar from "@/components/MoveeeTopBar";
import { bricolage } from "@/lib/lifestyle-font";
import "./shop-chrome.css";

// Scoped to the whole /lifestyle route tree (archive, category/tag/brand
// archives, product detail, checkout, edit) — same "nested layout, not the
// root one" pattern as apps/site/app/literary/layout.tsx. The Moveee
// Lifestyle is a fully standalone mini-site, same shape as The Moveee
// Literary: this layout is the ONLY place its header/footer are mounted —
// the sitewide Header.tsx returns null on every /lifestyle path and
// ConditionalFooter.tsx excludes /lifestyle entirely, so nothing from the rest
// of the site's chrome ever renders here. Bricolage Grotesque is the
// identity's display face (see the approved mockup this was built from),
// used by both the archive page's `.lfs-*` classes and the header/footer
// chrome in shop-chrome.css. The font itself is loaded once, in
// lib/lifestyle-font.ts, and imported here and by app/makers/layout.tsx —
// see that file's comment for why it can't be called separately in each.

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={bricolage.variable} style={{ paddingTop: "var(--topbar-h)" }}>
      <MoveeeTopBar />
      <ShopHeader />
      {children}
      <ShopFooter />
    </div>
  );
}
