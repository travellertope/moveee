"use client";

import { usePathname } from "next/navigation";
import "./MoveeeTopBar.css";

const PRODUCTS = [
  { label: "Magazine",  href: "/",          key: "magazine"  },
  { label: "Origins",   href: "/origins",   key: "origins"   },
  { label: "Lifestyle", href: "/lifestyle", key: "lifestyle" },
  { label: "Literary",  href: "/literary",  key: "literary"  },
  { label: "Stoop",     href: "/stoop",     key: "stoop"     },
  { label: "Commons",   href: "/commons",   key: "commons"   },
];

function activeKey(pathname: string): string {
  if (pathname.startsWith("/literary"))               return "literary";
  if (pathname.startsWith("/commons"))                return "commons";
  if (pathname.startsWith("/origins"))                return "origins";
  if (pathname.startsWith("/lifestyle") || pathname.startsWith("/makers")) return "lifestyle";
  if (pathname.startsWith("/stoop"))                  return "stoop";
  return "magazine";
}

export default function MoveeeTopBar() {
  const pathname = usePathname();
  const current  = activeKey(pathname);

  const ordered = [
    ...PRODUCTS.filter((p) => p.key === current),
    ...PRODUCTS.filter((p) => p.key !== current),
  ];

  return (
    <div className="mtb" role="navigation" aria-label="Moveee products">
      {/* Home anchor — logo links back to main site */}
      <a href="https://themoveee.com" className="mtb-home" aria-label="Moveee home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-white.png" alt="Moveee" className="mtb-home-logo" />
      </a>

      <div className="mtb-divider" aria-hidden="true" />

      <nav className="mtb-nav">
        {ordered.map(({ label, href, key }) => (
          <a
            key={key}
            href={key === "magazine" ? "https://themoveee.com" : href}
            className={`mtb-link${current === key ? " is-active" : ""}`}
            aria-current={current === key ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
