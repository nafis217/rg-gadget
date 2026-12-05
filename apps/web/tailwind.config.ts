import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-mode="dark"]'],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "var(--ink)",
        "ink-2": "var(--ink-2)",
        paper: "var(--paper)",
        white: "var(--white)",
        violet: "var(--violet)",
        "violet-soft": "var(--violet-soft)",
        aqua: "var(--aqua)",
        amber: "var(--amber)",
        lime: "var(--lime)",
        muted: "var(--muted)",
        "muted-dark": "var(--muted-dark)",
        success: "var(--success)",
        danger: "var(--danger)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        foreground: "var(--foreground)",
        "foreground-muted": "var(--foreground-muted)",
        accent: "var(--accent)",
        "accent-foreground": "var(--accent-foreground)",
        border: "var(--border)",
      },
      fontFamily: {
        heading: ["var(--font-heading)", "sans-serif"],
        sans: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        input: "var(--radius-input)",
        card: "var(--radius-card)",
        pill: "var(--radius-pill)",
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        orbit: "var(--shadow-orbit)",
      },
      backgroundImage: {
        "orbit-gradient": "var(--orbit-gradient)",
      },
      transitionDuration: {
        zone: "500ms",
      },
    },
  },
  plugins: [],
};

export default config;

