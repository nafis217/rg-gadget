import type { MetadataRoute } from "next";

// Static export: the sitemap is generated at build time and lists the storefront pages.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rggadget.pages.dev";
  const now = new Date();
  return ["", "/shop", "/compare", "/trade-in", "/warranty", "/stores", "/orders/track", "/privacy", "/terms"].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
  }));
}
