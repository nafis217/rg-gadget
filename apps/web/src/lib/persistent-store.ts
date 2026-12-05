"use client";

import { useSyncExternalStore } from "react";

export interface PersistentStore<T> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (next: T | ((prev: T) => T)) => void;
}

/**
 * A tiny localStorage-backed store for React's useSyncExternalStore.
 * The server (and the first hydration pass) always sees `fallback`, so markup matches;
 * the browser then switches to the saved value without a setState-in-effect round trip.
 * Changes made in other tabs are picked up through the `storage` event.
 */
export function createPersistentStore<T>(
  key: string,
  fallback: T,
  parse: (raw: unknown) => T | undefined = (raw) => raw as T
): PersistentStore<T> {
  let cache: { value: T } | null = null;
  const listeners = new Set<() => void>();

  const read = (): T => {
    if (cache) return cache.value;
    let value = fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) value = parse(JSON.parse(raw)) ?? fallback;
    } catch {
      /* storage unavailable or corrupt: use the fallback */
    }
    cache = { value };
    return value;
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) {
          cache = null;
          listener();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: read,
    getServerSnapshot: () => fallback,
    set(next) {
      const value = typeof next === "function" ? (next as (prev: T) => T)(read()) : next;
      cache = { value };
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* quota / private mode: keep the in-memory value */
      }
      listeners.forEach((l) => l());
    },
  };
}

export function usePersistentStore<T>(store: PersistentStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

/** Runtime guards for values read back from storage (which the user can edit). */
export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
