"use client";

import Link from "next/link";
import ProductUserMenu from "./ProductUserMenu";

const CONNECT_URL = "https://themoveee.com";

export default function StoopMasthead() {
  return (
    <header className="stp-header">
      <nav className="stp-nav">
        <Link href="/stoop" className="stp-nav-brand">
          The Moveee <span className="stp-sep">/</span> Stoop
        </Link>
        <ul className="stp-nav-links">
          <li><a href="#about">About</a></li>
          <li><a href="#how-it-works">How it works</a></li>
          <li><a href="#hosting">Hosting</a></li>
          <li><a href="#faq">FAQ</a></li>
        </ul>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <a href={`${CONNECT_URL}/connect/stoop`} className="stp-btn stp-btn-dark stp-btn-nav">
            Find a group
          </a>
          <ProductUserMenu signInLabel="Sign in" signInClassName="stp-btn stp-btn-nav" />
        </div>
      </nav>
    </header>
  );
}
