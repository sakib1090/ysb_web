/**
 * Internationalisation shared by web and mobile.
 *
 * Two kinds of strings:
 * - `messages`: keyed copy (`"nav.founders"`) for marketing and navigation text.
 * - `phrases`: interface labels keyed by their English text (gettext style), so existing components can be
 *   translated by wrapping a label in `tx()` without inventing a key for every button.
 *
 * Adding a language: add it to LOCALES, then add a `messages` and a `phrases` block. Missing entries fall back
 * to English, so a partly translated language never shows blank text. Bangla copy should be reviewed by a
 * Bangla editor before launch (docs/I18N.md).
 */
import type { Role } from "./types";

export const LOCALES = ["en", "bn"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_LABELS: Record<Locale, string> = { en: "English", bn: "বাংলা" };
/** BCP 47 tags used for Intl formatting and hreflang. */
export const LOCALE_TAGS: Record<Locale, string> = { en: "en-BD", bn: "bn-BD" };

const en = {
  "nav.about": "About",
  "nav.founders": "Founders",
  "nav.startups": "Startups",
  "nav.mentors": "Mentors",
  "nav.campus": "Campus Network",
  "nav.programs": "Programs",
  "nav.events": "Events",
  "nav.awards": "Awards",
  "nav.opportunities": "Opportunities",
  "nav.learn": "Learning Hub",
  "nav.stories": "Stories",
  "nav.news": "News",
  "nav.contact": "Contact",
  "nav.login": "Log in",
  "nav.join": "Join YSB",
  "nav.dashboard": "Dashboard",
  "nav.explore": "Explore",
  "nav.community": "Community",
  "nav.organisation": "Organisation",
  "hero.eyebrow": "National Youth Entrepreneurship Platform",
  "hero.title": "Where Young Ideas Become Ventures.",
  "hero.body": "Connecting Bangladesh's next generation of entrepreneurs through community, mentorship, innovation, and opportunity.",
  "hero.cta1": "Join the Community",
  "hero.cta2": "Explore Founders",
  "cta.title": "Your idea deserves a chance to grow.",
  "cta.member": "Become a Member",
  "cta.startup": "Register Your Startup",
  "search.placeholder": "Search founders, startups, mentors, events…",
  "footer.tagline": "An independent nonprofit initiative connecting young people, founders, ideas, businesses and opportunities across all 64 districts.",
  "common.viewAll": "View all",
  "common.demo": "Demo data",
  "common.loading": "Loading…",
  "common.retry": "Try again",
  "common.save": "Save",
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.error": "Something went wrong. Please try again.",
  "common.offline": "You appear to be offline. Check your connection and try again.",
  "common.empty": "Nothing here yet.",
} as const;

export type MessageKey = keyof typeof en;

export const messages: Record<Locale, Partial<Record<MessageKey, string>>> = {
  en,
  bn: {
    "nav.about": "আমাদের সম্পর্কে",
    "nav.founders": "উদ্যোক্তা",
    "nav.startups": "স্টার্টআপ",
    "nav.mentors": "মেন্টর",
    "nav.campus": "ক্যাম্পাস নেটওয়ার্ক",
    "nav.programs": "কর্মসূচি",
    "nav.events": "ইভেন্ট",
    "nav.awards": "অ্যাওয়ার্ড",
    "nav.opportunities": "সুযোগ",
    "nav.learn": "লার্নিং হাব",
    "nav.stories": "গল্প",
    "nav.news": "সংবাদ",
    "nav.contact": "যোগাযোগ",
    "nav.login": "লগ ইন",
    "nav.join": "YSB-তে যোগ দিন",
    "nav.dashboard": "ড্যাশবোর্ড",
    "nav.explore": "অন্বেষণ",
    "nav.community": "কমিউনিটি",
    "nav.organisation": "সংগঠন",
    "hero.eyebrow": "জাতীয় তরুণ উদ্যোক্তা প্ল্যাটফর্ম",
    "hero.title": "যেখানে তরুণদের আইডিয়া হয়ে ওঠে উদ্যোগ।",
    "hero.body": "কমিউনিটি, মেন্টরশিপ, উদ্ভাবন ও সুযোগের মাধ্যমে বাংলাদেশের পরবর্তী প্রজন্মের উদ্যোক্তাদের সংযুক্ত করছি।",
    "hero.cta1": "কমিউনিটিতে যোগ দিন",
    "hero.cta2": "উদ্যোক্তাদের খুঁজুন",
    "cta.title": "আপনার আইডিয়া বেড়ে ওঠার সুযোগ পাওয়ার যোগ্য।",
    "cta.member": "সদস্য হোন",
    "cta.startup": "আপনার স্টার্টআপ নিবন্ধন করুন",
    "search.placeholder": "উদ্যোক্তা, স্টার্টআপ, মেন্টর, ইভেন্ট খুঁজুন…",
    "footer.tagline": "একটি স্বাধীন অলাভজনক উদ্যোগ — ৬৪ জেলার তরুণ, উদ্যোক্তা, আইডিয়া, ব্যবসা ও সুযোগকে সংযুক্ত করছে।",
    "common.viewAll": "সব দেখুন",
    "common.demo": "ডেমো ডেটা",
    "common.loading": "লোড হচ্ছে…",
    "common.retry": "আবার চেষ্টা করুন",
    "common.save": "সংরক্ষণ করুন",
    "common.cancel": "বাতিল",
    "common.close": "বন্ধ করুন",
    "common.error": "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    "common.offline": "আপনি অফলাইনে আছেন বলে মনে হচ্ছে। সংযোগ দেখে আবার চেষ্টা করুন।",
    "common.empty": "এখানে এখনো কিছু নেই।",
  },
};

/** Interface labels keyed by their English text. English needs no entries. */
export const phrases: Record<Locale, Record<string, string>> = {
  en: {},
  bn: {
    // Dashboard navigation
    Overview: "সারসংক্ষেপ",
    "My Profile": "আমার প্রোফাইল",
    Profile: "প্রোফাইল",
    Ventures: "উদ্যোগ",
    "My Businesses": "আমার ব্যবসা",
    "Team Members": "টিম সদস্য",
    Ecosystem: "ইকোসিস্টেম",
    "My Network": "আমার নেটওয়ার্ক",
    Network: "নেটওয়ার্ক",
    Mentorship: "মেন্টরশিপ",
    Mentoring: "মেন্টরিং",
    Events: "ইভেন্ট",
    Awards: "অ্যাওয়ার্ড",
    Opportunities: "সুযোগ",
    "Saved Items": "সংরক্ষিত",
    Campus: "ক্যাম্পাস",
    "Campus Club": "ক্যাম্পাস ক্লাব",
    "Startup Ideas": "স্টার্টআপ আইডিয়া",
    Competitions: "প্রতিযোগিতা",
    Grow: "এগিয়ে চলুন",
    Learning: "শিক্ষা",
    Certificates: "সনদ",
    "Assigned Campus": "দায়িত্বপ্রাপ্ত ক্যাম্পাস",
    "Student Registrations": "শিক্ষার্থী নিবন্ধন",
    "Campus Events": "ক্যাম্পাস ইভেন্ট",
    "Campus Reports": "ক্যাম্পাস প্রতিবেদন",
    "Public Profile & Expertise": "পাবলিক প্রোফাইল ও দক্ষতা",
    Requests: "অনুরোধ",
    Sessions: "সেশন",
    "Discover Startups": "স্টার্টআপ খুঁজুন",
    "Club Overview": "ক্লাব সারসংক্ষেপ",
    "Institution Profile": "প্রতিষ্ঠানের প্রোফাইল",
    Club: "ক্লাব",
    Members: "সদস্য",
    "Executive Committee": "কার্যনির্বাহী কমিটি",
    "Startup Market": "স্টার্টআপ মার্কেট",
    "Activity Reports": "কার্যক্রম প্রতিবেদন",
    "Assigned Club": "দায়িত্বপ্রাপ্ত ক্লাব",
    "Approvals · Market": "অনুমোদন · মার্কেট",
    "District Overview": "জেলা সারসংক্ষেপ",
    "Assigned Campuses": "দায়িত্বপ্রাপ্ত ক্যাম্পাস",
    Reports: "প্রতিবেদন",
    "Division Overview": "বিভাগ সারসংক্ষেপ",
    "Districts & Campuses": "জেলা ও ক্যাম্পাস",
    "Report Review": "প্রতিবেদন পর্যালোচনা",
    "Platform Overview": "প্ল্যাটফর্ম সারসংক্ষেপ",
    Analytics: "বিশ্লেষণ",
    People: "সদস্যবৃন্দ",
    "Users & Roles": "ব্যবহারকারী ও ভূমিকা",
    Verification: "যাচাই",
    Mentors: "মেন্টর",
    Programmes: "কর্মসূচি",
    "Campus Management": "ক্যাম্পাস ব্যবস্থাপনা",
    Jury: "জুরি",
    Organisation: "সংগঠন",
    "Content (CMS)": "কনটেন্ট (CMS)",
    "Audit Log": "অডিট লগ",
    Settings: "সেটিংস",
    Notifications: "নোটিফিকেশন",
    // Roles
    Student: "শিক্ষার্থী",
    Founder: "উদ্যোক্তা",
    "Co-Founder": "সহ-উদ্যোক্তা",
    Mentor: "মেন্টর",
    Investor: "বিনিয়োগকারী",
    "Campus Ambassador": "ক্যাম্পাস অ্যাম্বাসেডর",
    "Club Admin": "ক্লাব অ্যাডমিন",
    "Faculty Advisor": "ফ্যাকাল্টি উপদেষ্টা",
    "District Coordinator": "জেলা সমন্বয়ক",
    "Divisional Coordinator": "বিভাগীয় সমন্বয়ক",
    "National Admin": "জাতীয় অ্যাডমিন",
    // Account & security (Phase 1 screens)
    "Two-factor authentication": "টু-ফ্যাক্টর অথেনটিকেশন",
    "Delete my account": "আমার অ্যাকাউন্ট মুছুন",
    "Confirm it's you": "নিশ্চিত করুন এটি আপনি",
    "Set up two-factor authentication": "টু-ফ্যাক্টর অথেনটিকেশন চালু করুন",
    "Safeguarding cases": "সুরক্ষা সংক্রান্ত কেস",
    Data: "ডেটা",
    Account: "অ্যাকাউন্ট",
    "Notification preferences": "নোটিফিকেশন পছন্দ",
  },
};

const fill = (s: string, vars?: Record<string, string | number>) => (vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : s);

/** Keyed message with English fallback and `{name}` placeholders. */
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>) {
  return fill(messages[locale]?.[key] ?? en[key] ?? key, vars);
}

/** Interface label keyed by its English text; returns the English text when there is no translation. */
export function translateText(locale: Locale, english: string, vars?: Record<string, string | number>) {
  return fill(phrases[locale]?.[english] ?? english, vars);
}

export const roleLabel = (locale: Locale, role: Role, english: string) => translateText(locale, english) || role;

// ── Locale-aware formatting (Intl). Timezone defaults to Bangladesh; pass the member's timezone when known.
export function formatNumberL(n: number, locale: Locale = DEFAULT_LOCALE) {
  return new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-IN").format(n);
}

/** Money in any ISO 4217 currency. BDT keeps the South Asian grouping (৳15,00,000). */
export function formatMoney(amount: number, currency = "BDT", locale: Locale = DEFAULT_LOCALE) {
  const tag = locale === "bn" ? "bn-BD" : currency === "BDT" || currency === "INR" ? "en-IN" : "en-US";
  return new Intl.NumberFormat(tag, { style: "currency", currency, maximumFractionDigits: currency === "BDT" ? 0 : 2, currencyDisplay: "narrowSymbol" }).format(amount);
}

export function formatDateTimeL(value: string | Date, opts: { locale?: Locale; timeZone?: string; time?: boolean } = {}) {
  const d = typeof value === "string" ? new Date(value) : value;
  const locale = opts.locale ?? DEFAULT_LOCALE;
  return new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(opts.time ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: opts.timeZone ?? "Asia/Dhaka",
  }).format(d);
}
