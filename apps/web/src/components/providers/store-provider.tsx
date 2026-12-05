"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { normalizeProduct, type Product, type ProductVariant } from "@/lib/catalog-data";
import { createPersistentStore, isStringArray, usePersistentStore } from "@/lib/persistent-store";

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantTitle: string;
  sku: string;
  pricePhp: number;
  quantity: number;
  backdropHex: string;
}

export interface StoreSettingsState {
  legalName: string;
  dtiNumber: string;
  storeAddress: string;
  phone: string;
  email: string;
  warrantyTerms: string;
  codMaxPhp: number;
  freeShippingThresholdPhp: number;
  spinWheelEnabled: boolean;
  recentOrderToastEnabled: boolean;
  /** False until real payment gateways are connected: checkout then offers COD and bank transfer only. */
  onlinePaymentsEnabled: boolean;
  bankTransferInstructions: string;
}

export interface StorefrontSection {
  key: string;
  title: string;
  visible: boolean;
}

interface StorefrontConfig {
  business: Pick<StoreSettingsState, "legalName" | "dtiNumber" | "storeAddress" | "phone" | "email" | "warrantyTerms">;
  codMaxPhp: number;
  freeShippingThresholdPhp: number;
  spinWheelEnabled: boolean;
  recentOrderToastEnabled: boolean;
  onlinePaymentsEnabled?: boolean;
  bankTransferInstructions?: string;
  sections: StorefrontSection[];
  announcements: string[];
  theme: { presetKey: string | null; violet: string; animationIntensity: string } | null;
}

export type LoadStatus = "loading" | "ready" | "error";

const PLACEHOLDER = "[PLACEHOLDER — SET IN ADMIN]";
const DEFAULT_SETTINGS: StoreSettingsState = {
  legalName: PLACEHOLDER,
  dtiNumber: PLACEHOLDER,
  storeAddress: PLACEHOLDER,
  phone: PLACEHOLDER,
  email: PLACEHOLDER,
  warrantyTerms: PLACEHOLDER,
  codMaxPhp: 25000,
  freeShippingThresholdPhp: 5000,
  spinWheelEnabled: false,
  recentOrderToastEnabled: false,
  onlinePaymentsEnabled: false,
  bankTransferInstructions: "",
};

export const MAX_QTY_PER_LINE = 20;

const isCartItem = (v: unknown): v is CartItem => {
  const c = v as CartItem;
  return !!c && typeof c.variantId === "string" && typeof c.productId === "string" && typeof c.quantity === "number";
};

const cartStore = createPersistentStore<CartItem[]>("rg-cart", [], (raw) =>
  Array.isArray(raw) ? raw.filter(isCartItem) : undefined
);
const wishlistStore = createPersistentStore<string[]>("rg-wishlist", [], (raw) => (isStringArray(raw) ? raw : undefined));
const compareStore = createPersistentStore<string[]>("rg-compare", [], (raw) => (isStringArray(raw) ? raw : undefined));
type Consent = "pending" | "accepted" | "declined";
const consentStore = createPersistentStore<Consent>("rg-dpa-consent", "pending", (raw) =>
  raw === "accepted" || raw === "declined" ? raw : undefined
);

interface StoreContextValue {
  /** Cart reconciled against the live catalogue (current prices; removed variants dropped). */
  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, variant: ProductVariant, qty?: number) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotalPhp: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;
  consentStatus: Consent;
  setConsentStatus: (s: "accepted" | "declined") => void;
  settings: StoreSettingsState;
  sections: StorefrontSection[];
  announcements: string[];
  products: Product[];
  catalogStatus: LoadStatus;
  reloadCatalog: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const savedCart = usePersistentStore(cartStore);
  const wishlist = usePersistentStore(wishlistStore);
  const compareIds = usePersistentStore(compareStore);
  const consentStatus = usePersistentStore(consentStore);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const catalog = useQuery({
    queryKey: ["catalog"],
    queryFn: async () => (await apiFetch<Product[]>("/catalog/products")).map(normalizeProduct),
  });
  const config = useQuery({
    queryKey: ["storefront-config"],
    queryFn: () => apiFetch<StorefrontConfig>("/storefront/config"),
  });

  const products = useMemo(() => catalog.data ?? [], [catalog.data]);
  const catalogStatus: LoadStatus = catalog.isPending ? "loading" : catalog.isError ? "error" : "ready";

  // Apply the theme published in Admin → Theme Studio.
  const theme = config.data?.theme;
  useEffect(() => {
    if (!theme) return;
    const root = document.documentElement;
    root.style.setProperty("--violet", theme.violet);
    root.setAttribute("data-motion", theme.animationIntensity.toLowerCase());
  }, [theme]);

  const settings = useMemo<StoreSettingsState>(() => {
    const c = config.data;
    if (!c) return DEFAULT_SETTINGS;
    const text = (v: string) => (v && v.trim() ? v : PLACEHOLDER);
    return {
      legalName: text(c.business.legalName),
      dtiNumber: text(c.business.dtiNumber),
      storeAddress: text(c.business.storeAddress),
      phone: text(c.business.phone),
      email: text(c.business.email),
      warrantyTerms: text(c.business.warrantyTerms),
      codMaxPhp: c.codMaxPhp,
      freeShippingThresholdPhp: c.freeShippingThresholdPhp,
      spinWheelEnabled: c.spinWheelEnabled,
      onlinePaymentsEnabled: c.onlinePaymentsEnabled ?? false,
      bankTransferInstructions: c.bankTransferInstructions ?? "",
      recentOrderToastEnabled: c.recentOrderToastEnabled,
    };
  }, [config.data]);

  const cart = useMemo(() => {
    if (catalogStatus !== "ready") return savedCart;
    const variants = new Map(products.flatMap((p) => p.variants.map((v) => [v.id, { p, v }] as const)));
    return savedCart.flatMap((item) => {
      const live = variants.get(item.variantId);
      if (!live) return [];
      return [{ ...item, name: live.p.name, slug: live.p.slug, variantTitle: live.v.title, sku: live.v.sku, pricePhp: live.v.pricePhp }];
    });
  }, [savedCart, products, catalogStatus]);

  const addToCart = (product: Product, variant: ProductVariant, qty = 1) => {
    cartStore.set((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variant.id ? { ...i, quantity: Math.min(MAX_QTY_PER_LINE, i.quantity + qty) } : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          slug: product.slug,
          name: product.name,
          variantTitle: variant.title,
          sku: variant.sku,
          pricePhp: variant.pricePhp,
          quantity: Math.min(MAX_QTY_PER_LINE, qty),
          backdropHex: variant.backdropHex,
        },
      ];
    });
    setCartOpen(true);
  };

  const removeFromCart = (variantId: string) => cartStore.set((prev) => prev.filter((i) => i.variantId !== variantId));

  const updateQty = (variantId: string, qty: number) => {
    if (qty <= 0) return removeFromCart(variantId);
    cartStore.set((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(MAX_QTY_PER_LINE, qty) } : i))
    );
  };

  const toggleIn = (list: string[], id: string, max?: number) => {
    if (list.includes(id)) return list.filter((x) => x !== id);
    return max && list.length >= max ? [...list.slice(1), id] : [...list, id];
  };

  const value: StoreContextValue = {
    cart,
    cartOpen,
    setCartOpen,
    addToCart,
    updateQty,
    removeFromCart,
    clearCart: () => cartStore.set([]),
    cartCount: cart.reduce((acc, i) => acc + i.quantity, 0),
    cartSubtotalPhp: cart.reduce((acc, i) => acc + i.pricePhp * i.quantity, 0),
    wishlist,
    toggleWishlist: (id) => wishlistStore.set((prev) => toggleIn(prev, id)),
    compareIds,
    toggleCompare: (id) => compareStore.set((prev) => toggleIn(prev, id, 4)),
    quickViewProduct,
    setQuickViewProduct,
    consentStatus,
    setConsentStatus: (s) => consentStore.set(s),
    settings,
    sections: config.data?.sections ?? [],
    announcements: config.data?.announcements ?? [],
    products,
    catalogStatus,
    reloadCatalog: () => void catalog.refetch(),
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
