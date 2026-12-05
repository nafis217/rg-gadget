"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { DEMO_PRODUCTS, type Product, type ProductVariant } from "@/lib/catalog-data";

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
}

const DEFAULT_SETTINGS: StoreSettingsState = {
  legalName: "[PLACEHOLDER — SET IN ADMIN]",
  dtiNumber: "[PLACEHOLDER — SET IN ADMIN]",
  storeAddress: "[PLACEHOLDER — SET IN ADMIN]",
  phone: "[PLACEHOLDER — SET IN ADMIN]",
  email: "[PLACEHOLDER — SET IN ADMIN]",
  warrantyTerms: "[PLACEHOLDER — SET IN ADMIN]",
  codMaxPhp: 25000,
  freeShippingThresholdPhp: 5000,
  spinWheelEnabled: false, // Off by default per specification
  recentOrderToastEnabled: false,
};

interface StoreContextValue {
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
  consentStatus: "pending" | "accepted" | "declined";
  setConsentStatus: (s: "accepted" | "declined") => void;
  settings: StoreSettingsState;
  updateSettings: (next: Partial<StoreSettingsState>) => void;
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [consentStatus, setConsentState] = useState<"pending" | "accepted" | "declined">("pending");
  const [settings, setSettings] = useState<StoreSettingsState>(DEFAULT_SETTINGS);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem("rg-cart");
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedWish = window.localStorage.getItem("rg-wishlist");
      if (savedWish) setWishlist(JSON.parse(savedWish));
      const savedCompare = window.localStorage.getItem("rg-compare");
      if (savedCompare) setCompareIds(JSON.parse(savedCompare));
      const savedConsent = window.localStorage.getItem("rg-dpa-consent") as "accepted" | "declined" | null;
      if (savedConsent) setConsentState(savedConsent);
      const savedSettings = window.localStorage.getItem("rg-store-settings");
      if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem("rg-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    window.localStorage.setItem("rg-wishlist", JSON.stringify(wishlist));
  }, [wishlist]);

  useEffect(() => {
    window.localStorage.setItem("rg-compare", JSON.stringify(compareIds));
  }, [compareIds]);

  const addToCart = (product: Product, variant: ProductVariant, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variant.id ? { ...i, quantity: i.quantity + qty } : i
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
          quantity: qty,
          backdropHex: variant.backdropHex,
        },
      ];
    });
    setCartOpen(true);
  };

  const updateQty = (variantId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prev) => prev.map((i) => (i.variantId === variantId ? { ...i, quantity: qty } : i)));
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 4) return [...prev.slice(1), productId];
      return [...prev, productId];
    });
  };

  const setConsentStatus = (s: "accepted" | "declined") => {
    setConsentState(s);
    window.localStorage.setItem("rg-dpa-consent", s);
  };

  const updateSettings = (next: Partial<StoreSettingsState>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...next };
      window.localStorage.setItem("rg-store-settings", JSON.stringify(merged));
      return merged;
    });
  };

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartSubtotalPhp = cart.reduce((acc, i) => acc + i.pricePhp * i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotalPhp,
        wishlist,
        toggleWishlist,
        compareIds,
        toggleCompare,
        quickViewProduct,
        setQuickViewProduct,
        consentStatus,
        setConsentStatus,
        settings,
        updateSettings,
        products,
        setProducts,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

