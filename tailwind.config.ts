import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0F2942",
          light: "#193D5E",
          dark: "#091B2C",
        },
        tealop: {
          DEFAULT: "#0D6E6E",
          light: "#128A8A",
          soft: "#E6F4F4",
        },
        terracotta: {
          DEFAULT: "#C84B31",
          light: "#DC5E44",
          soft: "#FCECE8",
        },
        emeraldop: {
          DEFAULT: "#157F5E",
          light: "#1CA077",
          soft: "#E7F6F1",
        },
        amberop: {
          DEFAULT: "#B4690E",
          soft: "#FEF5E7",
        },
        alabaster: "#F5F7FA",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
