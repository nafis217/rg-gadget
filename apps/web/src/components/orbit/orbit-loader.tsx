"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const FIRST_VISIT_KEY = "rg-orbit-intro-seen";

/**
 * Ring-draw loader: first visit only, completes under 1.2s, respects prefers-reduced-motion.
 */
export function OrbitLoader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = window.sessionStorage.getItem(FIRST_VISIT_KEY);
    if (reduced || seen) return;

    window.sessionStorage.setItem(FIRST_VISIT_KEY, "1");
    // Updates happen in timer callbacks (not synchronously in the effect) to avoid a cascading render.
    const show = window.setTimeout(() => setVisible(true), 0);
    const hide = window.setTimeout(() => setVisible(false), 1050);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink text-white"
          aria-label="Loading RG Gadget"
        >
          <div className="relative flex h-24 w-24 items-center justify-center">
            <svg viewBox="0 0 100 100" className="h-24 w-24 -rotate-90" fill="none">
              <defs>
                <linearGradient id="rgLoaderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--violet)" />
                  <stop offset="100%" stopColor="var(--aqua)" />
                </linearGradient>
              </defs>
              <motion.circle
                cx="50"
                cy="50"
                r="40"
                stroke="url(#rgLoaderGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="251.3"
                initial={{ strokeDashoffset: 251.3 }}
                animate={{ strokeDashoffset: 30 }}
                transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <motion.span
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="absolute font-heading text-lg font-bold tracking-wider"
            >
              RG
            </motion.span>
          </div>
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.25 }}
            className="mt-3 font-heading text-xs uppercase tracking-[0.25em] text-muted-dark"
          >
            Your tech, in orbit.
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

