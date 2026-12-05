import type { MetadataRoute } from "next";
import { DEMO_PRODUCTS } from "@/lib/catalog-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://rggadget.ph";
  const staticRoutes = ["", "/shop", "/compare", "/trade-in", "/warranty", "/stores", "/privacy", "/terms"].map(
    (route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
    })
  );
  const productRoutes = DEMO_PRODUCTS.map((p) => ({
    url: `${baseUrl}/product/${p.slug}`,
    lastModified: new Date(),
  }));
  return [...staticRoutes, ...productRoutes];
}

