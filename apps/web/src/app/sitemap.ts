import type { MetadataRoute } from "next";

// Rebuilt at most hourly so new products appear without a redeploy.
export const revalidate = 3600;

/** Server-side URL of the API (inside Docker this differs from the browser-facing NEXT_PUBLIC_API_URL). */
const API_URL = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1").replace(/\/$/, "");

async function productSlugs(): Promise<string[]> {
  try {
    const res = await fetch(`${API_URL}/catalog/products`, { next: { revalidate } });
    if (!res.ok) return [];
    const products: { slug: string }[] = await res.json();
    return products.map((p) => p.slug);
  } catch {
    // API unreachable at build/revalidate time: still serve the static pages.
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rggadget.ph";
  const now = new Date();
  const staticRoutes = ["", "/shop", "/compare", "/trade-in", "/warranty", "/stores", "/orders/track", "/privacy", "/terms"].map(
    (route) => ({ url: `${baseUrl}${route}`, lastModified: now })
  );
  const productRoutes = (await productSlugs()).map((slug) => ({
    url: `${baseUrl}/product/${encodeURIComponent(slug)}`,
    lastModified: now,
  }));
  return [...staticRoutes, ...productRoutes];
}
