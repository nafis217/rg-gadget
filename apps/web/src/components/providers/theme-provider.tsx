"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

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

const MODE_STORAGE_KEY = "rg-gadget-color-mode";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ColorMode>("light");
  const [zone, setZone] = useState<ZoneTheme>("default");
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  useEffect(() => {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY) as ColorMode | null;
    if (saved === "light" || saved === "dark") {
      setModeState(saved);
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setModeState("dark");
    }
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-mode", mode);
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  }, [mode]);

  useEffect(() => {
    if (zone === "default") {
      document.documentElement.removeAttribute("data-zone");
    } else {
      document.documentElement.setAttribute("data-zone", zone);
    }
  }, [zone]);

  const setMode = (next: ColorMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === "light" ? "dark" : "light"));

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

