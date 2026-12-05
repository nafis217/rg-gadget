"use client";

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createPersistentStore, usePersistentStore } from "@/lib/persistent-store";
import { ApiError } from "@/lib/api";

export type ColorMode = "light" | "dark";
export type ZoneTheme = "default" | "apple" | "dji" | "fitness";

interface ThemeContextValue {
  mode: ColorMode;
  setMode: (mode: ColorMode) => void;
  toggleMode: () => void;
  zone: ZoneTheme;
  setZone: (zone: ZoneTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** "system" until the shopper picks a mode explicitly. */
const modeStore = createPersistentStore<ColorMode | "system">("rg-gadget-color-mode", "system", (raw) =>
  raw === "light" || raw === "dark" ? raw : undefined
);

const DARK_QUERY = "(prefers-color-scheme: dark)";
const subscribeToSystemMode = (onChange: () => void) => {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};

function useSystemPrefersDark(): boolean {
  return useSyncExternalStore(subscribeToSystemMode, () => window.matchMedia(DARK_QUERY).matches, () => false);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const savedMode = usePersistentStore(modeStore);
  const systemDark = useSystemPrefersDark();
  const mode: ColorMode = savedMode === "system" ? (systemDark ? "dark" : "light") : savedMode;
  const [zone, setZone] = useState<ZoneTheme>("default");
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
            // Client errors (auth, validation, not found) will not fix themselves: fail fast.
            retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
        },
      })
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
  }, [mode]);

  useEffect(() => {
    if (zone === "default") {
      document.documentElement.removeAttribute("data-zone");
    } else {
      document.documentElement.setAttribute("data-zone", zone);
    }
  }, [zone]);

  const setMode = (next: ColorMode) => modeStore.set(next);
  const toggleMode = () => modeStore.set(mode === "light" ? "dark" : "light");

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={{ mode, setMode, toggleMode, zone, setZone }}>
        {children}
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

