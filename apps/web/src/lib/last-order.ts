import { useMemo, useSyncExternalStore } from "react";

/**
 * The most recent order placed in this browser tab, so the success page can show the
 * reference and pre-fill order tracking. Kept in sessionStorage only (not shared across tabs
 * and cleared when the tab closes) because it contains the customer's email.
 */
export interface LastOrder {
  orderNumber: string;
  email: string;
  totalPhp: number;
  paymentStatus: string;
  channel: string;
}

const KEY = "rg-last-order";

export function saveLastOrder(order: LastOrder) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Storage disabled (private mode): the success page falls back to the URL's order number.
  }
}

function readRaw(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const noopSubscribe = () => () => {};

/** The last order, or null during server rendering / when none was placed in this tab. */
export function useLastOrder(): LastOrder | null {
  const raw = useSyncExternalStore(noopSubscribe, readRaw, () => null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      const v = JSON.parse(raw) as Partial<LastOrder>;
      return typeof v.orderNumber === "string" && typeof v.email === "string" ? (v as LastOrder) : null;
    } catch {
      return null;
    }
  }, [raw]);
}
