import { WEBSITE_DEFAULTS, type WebsiteSettings } from "@ysb/shared";

/**
 * Brand theme overrides from Website settings. Only emitted when they differ from the built-in design tokens.
 * The colour is validated as #rrggbb on save, and the font comes from a fixed list, so nothing user-typed is
 * ever written into CSS as-is.
 */
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

export function themeCss(s: WebsiteSettings): string {
  const parts: string[] = [];
  if (/^#[0-9a-f]{6}$/i.test(s.brandColor) && s.brandColor.toLowerCase() !== WEBSITE_DEFAULTS.brandColor) {
    const base = hex(s.brandColor);
    const white = [255, 255, 255];
    const black = [0, 0, 0];
    const shades: Record<string, number[]> = {
      50: mix(base, white, 0.94), 100: mix(base, white, 0.86), 200: mix(base, white, 0.72), 300: mix(base, white, 0.5),
      500: mix(base, white, 0.12), 600: base, 700: mix(base, black, 0.15), 800: mix(base, black, 0.35), 900: mix(base, black, 0.55),
    };
    parts.push(...Object.entries(shades).map(([k, v]) => `--color-brand-${k}:${toHex(v)};`));
  }
  if (s.font === "system") parts.push(`--font-sans:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Hind Siliguri",sans-serif;`);
  if (s.font === "hind") parts.push(`--font-sans:"Hind Siliguri","Inter Variable",ui-sans-serif,system-ui,sans-serif;`);
  return parts.length ? `:root{${parts.join("")}}` : "";
}
