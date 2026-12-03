import React from "react";
import LifestyleLandingClient from "./LifestyleLandingClient";
import { Metadata } from "next";
import {
  getProductsWithFallback,
  GET_PRODUCTS,
  GET_PRODUCTS_UNORDERED,
  GET_PRODUCTS_EXTRA,
  GET_PRODUCTS_EXTRA_UNORDERED,
} from "@/lib/wp";
import { getShopCountryParam } from "./components/shopCountry";
import { fetchLifestyleGatherings } from "@/lib/fetchLifestyleGatherings";

export const revalidate = 3600;

const LIFESTYLE_TITLE = "The Moveee Lifestyle";
const LIFESTYLE_DESC =
  "A physical space for people who live for culture — a shop of things worth owning, a café counter, and weekly gatherings around books, film, and music. Open in Akure.";

export const metadata: Metadata = {
  title: { absolute: LIFESTYLE_TITLE },
  description: LIFESTYLE_DESC,
  alternates: { canonical: "https://themoveee.com/lifestyle" },
  openGraph: {
    title: LIFESTYLE_TITLE,
    description: LIFESTYLE_DESC,
    url: "https://themoveee.com/lifestyle",
    siteName: "Moveee Magazine",
    type: "website",
    images: [{ url: "/og-fallback.png", width: 1200, height: 630, alt: LIFESTYLE_TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    site: "@moveeemedia",
    creator: "@moveeemedia",
    title: LIFESTYLE_TITLE,
    description: LIFESTYLE_DESC,
  },
};

export default async function LifestyleLandingPage() {
  const shopCountry = await getShopCountryParam();

  const [prodResult, extraResult] = await Promise.allSettled([
    getProductsWithFallback(GET_PRODUCTS, GET_PRODUCTS_UNORDERED, { first: 6 }),
    getProductsWithFallback(GET_PRODUCTS_EXTRA, GET_PRODUCTS_EXTRA_UNORDERED, {
      first: 6,
      country: shopCountry,
    }),
  ]);

  let products: any[] = prodResult.status === "fulfilled"
    ? (prodResult.value?.products?.nodes ?? [])
    : [];

  if (extraResult.status === "fulfilled" && products.length) {
    const extraNodes: any[] = extraResult.value?.products?.nodes ?? [];
    const extraById = new Map<number, any>(extraNodes.map((n: any) => [n.databaseId, n]));
    products = products.map((p: any) => {
      const extra = extraById.get(p.databaseId);
      if (!extra) return p;
      const dp = extra.displayPrice;
      return {
        ...p,
        vendorProfile: extra.vendorProfile,
        featured: extra.featured,
        price: dp?.price ?? p.price,
        proPrice: dp?.proPrice ?? null,
      };
    });
  }

  // Show featured products first, then fill up to 4 total
  const featured = products.filter((p: any) => p.featured);
  const rest = products.filter((p: any) => !p.featured);
  const previewProducts = [...featured, ...rest].slice(0, 4);
  const gatherings = await fetchLifestyleGatherings().catch(() => []);

  return <LifestyleLandingClient previewProducts={previewProducts} gatherings={gatherings} />;
}
