/**
 * YSB design tokens — single source of truth for web (Tailwind @theme mirrors these)
 * and mobile (imported directly by React Native StyleSheets).
 */
export const colors = {
  brand: {
    50: "#F0FDF4",
    100: "#DCFCE7",
    200: "#BBF7D0",
    300: "#86EFAC",
    500: "#22A355",
    600: "#15803D", // Primary green
    700: "#166534",
    800: "#14532D", // Deep green
    900: "#0B3A1F",
  },
  navy: "#101828",
  ink: {
    900: "#101828",
    700: "#344054",
    500: "#64748B",
    400: "#94A3B8",
    300: "#CBD5E1",
    200: "#E2E8F0",
    100: "#F1F5F9",
    50: "#F8FAFC",
  },
  white: "#FFFFFF",
  background: "#F8FAFC",
  border: "#E2E8F0",
  success: "#16A34A",
  warning: "#F59E0B",
  warningText: "#B45309",
  error: "#DC2626",
  info: "#2563EB",
  // Accent used sparingly — the red disc of the national flag, for award/emphasis moments only
  signal: "#E0322F",
} as const;

export const radii = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const spacing = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64, 20: 80, 24: 96 } as const;

export const typography = {
  fontFamily: { en: "Inter", bn: "Hind Siliguri" },
  scale: {
    display: { size: 56, line: 60, weight: "600", tracking: -1.6 },
    h1: { size: 40, line: 46, weight: "600", tracking: -1.0 },
    h2: { size: 30, line: 36, weight: "600", tracking: -0.6 },
    h3: { size: 22, line: 28, weight: "600", tracking: -0.3 },
    h4: { size: 18, line: 26, weight: "600", tracking: -0.2 },
    body: { size: 16, line: 26, weight: "400", tracking: 0 },
    small: { size: 14, line: 20, weight: "400", tracking: 0 },
    caption: { size: 12, line: 16, weight: "500", tracking: 0.2 },
  },
} as const;

export const breakpoints = { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1440 } as const;

export const shadows = {
  xs: "0 1px 2px rgba(16,24,40,0.05)",
  sm: "0 1px 3px rgba(16,24,40,0.08), 0 1px 2px rgba(16,24,40,0.04)",
  md: "0 8px 24px -6px rgba(16,24,40,0.10), 0 2px 6px rgba(16,24,40,0.04)",
  lg: "0 24px 48px -12px rgba(16,24,40,0.18)",
} as const;
