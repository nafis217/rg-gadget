import type { ZoneTheme } from "@/components/providers/theme-provider";

export interface ProductVariant {
  id: string;
  sku: string;
  title: string;
  colorName: string;
  colorHex: string;
  backdropHex: string;
  storage?: string;
  ram?: string;
  pricePhp: number;
  compareAtPhp?: number;
  stock: number;
}

export interface ProductSpec {
  group: string;
  key: string;
  value: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  zoneTheme: ZoneTheme;
  brandSlug: string;
  brandName: string;
  condition: "BrandNew" | "OpenBox" | "PreOwned";
  isPreOrder?: boolean;
  preOrderEta?: string;
  isDjiDrone?: boolean;
  isFlashDeal?: boolean;
  flashEndsAt?: string;
  flashSold?: number;
  flashCap?: number;
  whatsInTheBox: string[];
  specs: ProductSpec[];
  variants: ProductVariant[];
  imageLabel: string;
  imageUrl?: string | null;
}

/** Storefront navigation categories (marketing copy). Slugs match the API's categories. */
export const CATEGORIES = [
  { slug: "apple", name: "iPhone & Apple", zone: "apple" as ZoneTheme, fromPhp: 14990, count: 4, desc: "iPhone, MacBook, iPad, Watch & AirPods" },
  { slug: "dji", name: "DJI Drones & Cams", zone: "dji" as ZoneTheme, fromPhp: 21990, count: 3, desc: "Drones, gimbals & pocket cinema" },
  { slug: "fitness", name: "Fitness & Wearables", zone: "fitness" as ZoneTheme, fromPhp: 8990, count: 2, desc: "GPS watches, rings & recovery tech" },
  { slug: "accessories", name: "Action & Accessories", zone: "default" as ZoneTheme, fromPhp: 1490, count: 2, desc: "Action cams, GaN chargers & mounts" },
];

const ZONES: ZoneTheme[] = ["default", "apple", "dji", "fitness"];
const CONDITIONS: Product["condition"][] = ["BrandNew", "OpenBox", "PreOwned"];

/** API JSON → storefront Product. Defensive about enum-like strings and optional fields. */
export function normalizeProduct(raw: Product): Product {
  return {
    ...raw,
    zoneTheme: ZONES.includes(raw.zoneTheme) ? raw.zoneTheme : "default",
    condition: CONDITIONS.includes(raw.condition) ? raw.condition : "BrandNew",
    preOrderEta: raw.preOrderEta ?? undefined,
    flashEndsAt: raw.flashEndsAt ?? undefined,
    flashSold: raw.flashSold ?? undefined,
    flashCap: raw.flashCap ?? undefined,
    whatsInTheBox: raw.whatsInTheBox ?? [],
    specs: raw.specs ?? [],
    variants: (raw.variants ?? []).map((v) => ({
      ...v,
      storage: v.storage ?? undefined,
      ram: v.ram ?? undefined,
      compareAtPhp: v.compareAtPhp ?? undefined,
    })),
  };
}

export const FAQS = [
  {
    q: "Are RG Gadget units brand new and sealed?",
    a: "Yes, every product listing clearly states its condition (Brand New, Open Box, or Pre-Owned). RG Gadget is an independent gadget retailer and is not an authorized Apple or DJI reseller.",
  },
  {
    q: "What payment methods do you accept in the Philippines?",
    a: "We accept GCash, Maya, QR Ph, credit/debit cards, card installments, BillEase/Home Credit (where enabled), Bank Transfer with proof upload, and Cash on Delivery (COD) up to the admin-configured limit.",
  },
  {
    q: "How fast is delivery across the Philippines?",
    a: "Metro Manila orders can use same-day Lalamove/Grab or store pickup. Provincial orders ship via J&T Express, LBC, or Ninja Van within 2–6 business days.",
  },
  {
    q: "Do I need to register my DJI drone with CAAP?",
    a: "Before flying any RPAS/drone in the Philippines, please review the Civil Aviation Authority of the Philippines (CAAP) rules at https://www.caap.gov.ph/rpas-regulations/.",
  },
];

