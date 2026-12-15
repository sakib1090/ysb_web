/** Locale-aware helpers shared by web and mobile. */
export type Lang = "en" | "bn";

const bnDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
export const toBnDigits = (s: string) => s.replace(/\d/g, (d) => bnDigits[Number(d)]);

/** BDT with South-Asian digit grouping: ৳15,00,000 */
export function formatBDT(amount: number, lang: Lang = "en") {
  const s = "৳" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);
  return lang === "bn" ? toBnDigits(s) : s;
}

const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthsBn = ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্ট", "অক্টো", "নভে", "ডিসে"];

export function formatDate(iso: string, lang: Lang = "en", withYear = true) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const out = lang === "bn" ? `${d} ${monthsBn[m - 1]}${withYear ? " " + y : ""}` : `${d} ${monthsEn[m - 1]}${withYear ? " " + y : ""}`;
  return lang === "bn" ? toBnDigits(out) : out;
}

export function dateParts(iso: string) {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { day: String(d), month: monthsEn[m - 1].toUpperCase() };
}

/** The offline demo build pins "today" so its fictional data stays coherent. */
export const DEMO_TODAY = "2026-11-25";
/**
 * Today's date (YYYY-MM-DD, Asia/Dhaka). Real date in production; the offline demo build sets
 * `globalThis.__YSB_FIXED_TODAY__` to DEMO_TODAY.
 */
export function todayISO(): string {
  const fixed = (globalThis as { __YSB_FIXED_TODAY__?: string }).__YSB_FIXED_TODAY__;
  if (fixed) return fixed;
  return new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
}
export function daysUntil(iso: string, from = todayISO()) {
  return Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(from)) / 86400000);
}

export const initials = (name: string) =>
  name.replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Engr\.)\s*/, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
