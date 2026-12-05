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
}

export const CATEGORIES = [
  { slug: "apple", name: "iPhone & Apple", zone: "apple" as ZoneTheme, fromPhp: 14990, count: 4, desc: "iPhone, MacBook, iPad, Watch & AirPods" },
  { slug: "dji", name: "DJI Drones & Cams", zone: "dji" as ZoneTheme, fromPhp: 21990, count: 3, desc: "Drones, gimbals & pocket cinema" },
  { slug: "fitness", name: "Fitness & Wearables", zone: "fitness" as ZoneTheme, fromPhp: 8990, count: 2, desc: "GPS watches, rings & recovery tech" },
  { slug: "accessories", name: "Action & Accessories", zone: "default" as ZoneTheme, fromPhp: 1490, count: 2, desc: "Action cams, GaN chargers & mounts" },
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: "prod-iphone-16-pm",
    name: "iPhone 16 Pro Max",
    slug: "iphone-16-pro-max",
    tagline: "Titanium power, A18 Pro, Camera Control.",
    description: "Engineered in Grade 5 titanium with a 6.9-inch Super Retina XDR display and 4K 120 fps Dolby Vision.",
    categorySlug: "apple",
    categoryName: "iPhone & Apple",
    zoneTheme: "apple",
    brandSlug: "apple",
    brandName: "Apple",
    condition: "BrandNew",
    isFlashDeal: true,
    flashEndsAt: new Date(Date.now() + 1000 * 60 * 60 * 36).toISOString(),
    flashSold: 7,
    flashCap: 10,
    whatsInTheBox: ["iPhone 16 Pro Max", "USB-C Charge Cable (1 m)", "Documentation"],
    specs: [
      { group: "Display", key: "Size", value: "6.9-inch Super Retina XDR OLED" },
      { group: "Chip", key: "Processor", value: "A18 Pro (6-core GPU)" },
      { group: "Camera", key: "Main", value: "48MP Fusion + 5x Telephoto" },
    ],
    imageLabel: "iPhone 16 Pro Max",
    variants: [
      { id: "var-ip16-256-des", sku: "IP16PM-256-DES", title: "256GB / Desert Titanium", colorName: "Desert Titanium", colorHex: "#C4A484", backdropHex: "#C4A484", storage: "256GB", ram: "8GB", pricePhp: 81990, compareAtPhp: 89990, stock: 12 },
      { id: "var-ip16-512-nat", sku: "IP16PM-512-NAT", title: "512GB / Natural Titanium", colorName: "Natural Titanium", colorHex: "#9B9A96", backdropHex: "#5B3DF5", storage: "512GB", ram: "8GB", pricePhp: 94990, compareAtPhp: 99990, stock: 8 },
    ],
  },
  {
    id: "prod-macbook-air-m3",
    name: "MacBook Air 13 M3",
    slug: "macbook-air-13-m3",
    tagline: "Lean. Mean. M3 machine.",
    description: "Supercharged by the M3 chip with up to 18 hours of battery life in a fanless aluminum enclosure.",
    categorySlug: "apple",
    categoryName: "iPhone & Apple",
    zoneTheme: "apple",
    brandSlug: "apple",
    brandName: "Apple",
    condition: "BrandNew",
    whatsInTheBox: ["MacBook Air 13-inch", "35W Dual USB-C Power Adapter", "USB-C to MagSafe 3 Cable"],
    specs: [
      { group: "Display", key: "Panel", value: "13.6-inch Liquid Retina" },
      { group: "Memory", key: "Unified RAM", value: "16GB" },
      { group: "Battery", key: "Runtime", value: "Up to 18 hours" },
    ],
    imageLabel: "MacBook Air M3",
    variants: [
      { id: "var-mba-16-512", sku: "MBA13-M3-16-512", title: "16GB / 512GB Midnight", colorName: "Midnight", colorHex: "#1E2538", backdropHex: "#5B3DF5", storage: "512GB", ram: "16GB", pricePhp: 74990, stock: 9 },
      { id: "var-mba-16-256", sku: "MBA13-M3-16-256", title: "16GB / 256GB Starlight", colorName: "Starlight", colorHex: "#E8E2D5", backdropHex: "#A08CFF", storage: "256GB", ram: "16GB", pricePhp: 64990, stock: 14 },
    ],
  },
  {
    id: "prod-dji-mini-4-pro",
    name: "DJI Mini 4 Pro Fly More Combo",
    slug: "dji-mini-4-pro",
    tagline: "4K/60fps HDR with omnidirectional obstacle sensing.",
    description: "Under 249g foldable camera drone with True Vertical Shooting and 20km FHD video transmission.",
    categorySlug: "dji",
    categoryName: "DJI Drones & Cams",
    zoneTheme: "dji",
    brandSlug: "dji",
    brandName: "DJI",
    condition: "BrandNew",
    isDjiDrone: true,
    isFlashDeal: true,
    flashEndsAt: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
    flashSold: 5,
    flashCap: 8,
    whatsInTheBox: ["DJI Mini 4 Pro Aircraft", "DJI RC 2 Controller", "3x Intelligent Flight Batteries", "Two-Way Charging Hub", "Shoulder Bag"],
    specs: [
      { group: "Flight", key: "Takeoff Weight", value: "< 249 g" },
      { group: "Camera", key: "Sensor", value: "1/1.3-inch CMOS, 4K/60fps HDR" },
      { group: "Sensing", key: "Obstacle Avoidance", value: "Omnidirectional Binocular Vision" },
    ],
    imageLabel: "DJI Mini 4 Pro",
    variants: [
      { id: "var-dji-m4p-fmc", sku: "DJI-M4P-FMC", title: "Fly More Combo (DJI RC 2)", colorName: "Light Gray", colorHex: "#C7CBD1", backdropHex: "#2EE6C5", pricePhp: 59990, compareAtPhp: 66990, stock: 6 },
    ],
  },
  {
    id: "prod-dji-osmo-pocket-3",
    name: "DJI Osmo Pocket 3 Creator Combo",
    slug: "dji-osmo-pocket-3",
    tagline: "1-inch CMOS pocket gimbal camera.",
    description: "Capture crisp 4K/120fps footage with 3-axis mechanical stabilization and a 2-inch rotatable OLED touchscreen.",
    categorySlug: "dji",
    categoryName: "DJI Drones & Cams",
    zoneTheme: "dji",
    brandSlug: "dji",
    brandName: "DJI",
    condition: "BrandNew",
    isPreOrder: true,
    preOrderEta: "Ships in 7–10 business days",
    whatsInTheBox: ["Osmo Pocket 3", "DJI Mic 2 Transmitter", "Battery Handle", "Mini Tripod", "Carrying Bag"],
    specs: [
      { group: "Sensor", key: "Size", value: "1-inch CMOS" },
      { group: "Video", key: "Max Frame Rate", value: "4K / 120fps" },
    ],
    imageLabel: "Osmo Pocket 3",
    variants: [
      { id: "var-dji-op3-cc", sku: "DJI-OP3-CC", title: "Creator Combo", colorName: "Matte Black", colorHex: "#181C28", backdropHex: "#2EE6C5", pricePhp: 38990, stock: 0 },
    ],
  },
  {
    id: "prod-garmin-fr-265",
    name: "Garmin Forerunner 265",
    slug: "garmin-forerunner-265",
    tagline: "Bright AMOLED GPS running smartwatch.",
    description: "Train smarter with training readiness, HRV status, multi-band GPS, and up to 13 days of battery life.",
    categorySlug: "fitness",
    categoryName: "Fitness & Wearables",
    zoneTheme: "fitness",
    brandSlug: "garmin",
    brandName: "Garmin",
    condition: "BrandNew",
    whatsInTheBox: ["Forerunner 265 Watch", "USB-C Charging/Data Cable", "Quick Start Manual"],
    specs: [
      { group: "Display", key: "Type", value: "1.3-inch AMOLED Touchscreen" },
      { group: "Battery", key: "Smartwatch Mode", value: "Up to 13 days" },
      { group: "Water", key: "Rating", value: "5 ATM" },
    ],
    imageLabel: "Garmin Forerunner 265",
    variants: [
      { id: "var-gar-265-blk", sku: "GAR-FR265-BLK", title: "46mm / Black & Aqua", colorName: "Black", colorHex: "#111622", backdropHex: "#C6F432", pricePhp: 26990, stock: 11 },
    ],
  },
  {
    id: "prod-apple-watch-ultra-2",
    name: "Apple Watch Ultra 2",
    slug: "apple-watch-ultra-2",
    tagline: "Rugged 49mm titanium GPS + Cellular.",
    description: "Built for endurance athletes, divers, and outdoor explorers with a 3000-nit display.",
    categorySlug: "apple",
    categoryName: "iPhone & Apple",
    zoneTheme: "apple",
    brandSlug: "apple",
    brandName: "Apple",
    condition: "BrandNew",
    whatsInTheBox: ["Apple Watch Ultra 2", "Trail Loop Band", "Magnetic Fast Charger to USB-C"],
    specs: [
      { group: "Case", key: "Material", value: "49mm Grade 5 Titanium" },
      { group: "Water", key: "Depth", value: "100m / EN13319" },
    ],
    imageLabel: "Watch Ultra 2",
    variants: [
      { id: "var-awu2-blk", sku: "AWU2-49-BLK", title: "49mm / Black Titanium", colorName: "Black Titanium", colorHex: "#1B1E24", backdropHex: "#5B3DF5", pricePhp: 54990, stock: 5 },
    ],
  },
  {
    id: "prod-airpods-pro-2",
    name: "AirPods Pro (2nd Gen, USB-C)",
    slug: "airpods-pro-2",
    tagline: "Adaptive Audio & H2 Active Noise Cancellation.",
    description: "Up to 2x more Active Noise Cancellation with MagSafe Charging Case (USB-C).",
    categorySlug: "accessories",
    categoryName: "Action & Accessories",
    zoneTheme: "default",
    brandSlug: "apple",
    brandName: "Apple",
    condition: "BrandNew",
    whatsInTheBox: ["AirPods Pro 2", "MagSafe Charging Case (USB-C)", "Silicone Ear Tips (XS, S, M, L)", "USB-C Cable"],
    specs: [
      { group: "Chip", key: "Audio", value: "Apple H2" },
      { group: "Battery", key: "Listening Time", value: "Up to 6 hrs (30 hrs with case)" },
    ],
    imageLabel: "AirPods Pro 2",
    variants: [
      { id: "var-app2-wht", sku: "APP2-USBC-WHT", title: "USB-C / White", colorName: "White", colorHex: "#F2F4F8", backdropHex: "#A08CFF", pricePhp: 14990, stock: 22 },
    ],
  },
  {
    id: "prod-insta360-x4",
    name: "Insta360 X4 8K Action Camera",
    slug: "insta360-x4",
    tagline: "8K 360° action capture with invisible selfie stick.",
    description: "Waterproof to 10m with FlowState stabilization and removable lens guards.",
    categorySlug: "accessories",
    categoryName: "Action & Accessories",
    zoneTheme: "dji",
    brandSlug: "insta360",
    brandName: "Insta360",
    condition: "BrandNew",
    whatsInTheBox: ["Insta360 X4", "Standard Lens Guards", "2290mAh Battery", "USB-C Cable"],
    specs: [
      { group: "Video", key: "360 Resolution", value: "8K at 30fps" },
      { group: "Waterproof", key: "Depth", value: "10m (50m with Dive Case)" },
    ],
    imageLabel: "Insta360 X4",
    variants: [
      { id: "var-x4-blk", sku: "INSTA-X4-8K", title: "Standard Bundle", colorName: "Graphite", colorHex: "#20242E", backdropHex: "#2EE6C5", pricePhp: 31990, stock: 7 },
    ],
  },
];

export const HERO_ORBIT_PRODUCTS = DEMO_PRODUCTS.slice(0, 4);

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

