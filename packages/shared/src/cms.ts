/**
 * CMS content model shared by the server (validation), the admin editor (forms) and the website (rendering).
 *
 * A page is an ordered list of sections. Each section type declares its fields here; the server keeps only
 * these fields (unknown keys are dropped, lengths capped, links and icons checked), the admin panel builds its
 * forms from them, and the website renders each type with the brand's own layout. Text fields marked `i18n`
 * have an optional Bangla twin stored as `<key>_bn`.
 */

export const ICONS = [
  "Users", "School", "HeartHandshake", "Trophy", "CalendarDays", "BookOpen", "BadgeCheck", "MapPin", "Store", "Sprout", "Award",
  "GraduationCap", "Rocket", "Target", "Eye", "Scale", "FileSearch", "FileCheck2", "Gavel", "ShieldCheck", "Handshake", "Landmark",
  "Network", "Mail", "Phone", "Clock", "Globe", "Lightbulb", "Briefcase", "Building2", "Megaphone", "Star", "Sparkles", "Info",
  "AlertTriangle", "CheckCircle2", "Newspaper", "Mic", "Leaf", "Heart", "Flag", "Compass", "Layers", "LineChart", "Wallet",
] as const;
export type IconName = (typeof ICONS)[number];

export type FieldDef =
  | { key: string; label: string; type: "text"; max?: number; required?: boolean; i18n?: boolean; help?: string; placeholder?: string }
  | { key: string; label: string; type: "textarea"; max?: number; required?: boolean; i18n?: boolean; help?: string }
  | { key: string; label: string; type: "markdown"; max?: number; required?: boolean; i18n?: boolean; help?: string }
  | { key: string; label: string; type: "url"; required?: boolean; help?: string }
  | { key: string; label: string; type: "icon"; required?: boolean }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[]; required?: boolean; help?: string }
  | { key: string; label: string; type: "number"; min: number; max: number; help?: string }
  | { key: string; label: string; type: "boolean"; help?: string }
  | { key: string; label: string; type: "media"; accept: "image" | "document" | "any"; required?: boolean; help?: string }
  | { key: string; label: string; type: "block"; required?: boolean }
  | { key: string; label: string; type: "list"; fields: FieldDef[]; max: number; itemLabel: string; help?: string };

export type SectionCategory = "Page top" | "Text & layout" | "Live platform content" | "Modules" | "Media" | "Built-in";

export type SectionDef = {
  type: string;
  label: string;
  description: string;
  category: SectionCategory;
  fields: FieldDef[];
  defaults: Record<string, unknown>;
  /** Built-in sections hold an app feature (a directory, a form); editors can't add or remove them. */
  system?: boolean;
};

const t = (key: string, label: string, o: { max?: number; required?: boolean; i18n?: boolean; help?: string; placeholder?: string } = {}): FieldDef => ({ key, label, type: "text", max: o.max ?? 200, i18n: o.i18n ?? true, ...o });
const ta = (key: string, label: string, o: { max?: number; required?: boolean; help?: string } = {}): FieldDef => ({ key, label, type: "textarea", max: o.max ?? 600, i18n: true, ...o });
const md = (key: string, label: string, o: { max?: number; required?: boolean; help?: string } = {}): FieldDef => ({ key, label, type: "markdown", max: o.max ?? 20000, i18n: true, ...o });
const url = (key: string, label: string, o: { required?: boolean; help?: string } = {}): FieldDef => ({ key, label, type: "url", ...o });
const bool = (key: string, label: string, help?: string): FieldDef => ({ key, label, type: "boolean", help });
const num = (key: string, label: string, min: number, max: number, help?: string): FieldDef => ({ key, label, type: "number", min, max, help });
const sel = (key: string, label: string, options: [string, string][], help?: string): FieldDef => ({ key, label, type: "select", options: options.map(([value, l]) => ({ value, label: l })), help });

/** Heading block used by most content sections: optional number, eyebrow, title, intro and a "see all" link. */
const heading = (o: { link?: boolean } = {}): FieldDef[] => [
  t("index", "Section number", { max: 4, i18n: false, help: "Small number before the eyebrow, e.g. 01. Leave empty to hide." }),
  t("eyebrow", "Eyebrow", { max: 80 }),
  t("title", "Title", { max: 160 }),
  ta("body", "Introduction", { max: 400 }),
  ...(o.link ? [t("linkLabel", "Link label", { max: 60 }), url("linkHref", "Link address")] : []),
];
const buttons = (max = 3): FieldDef => ({
  key: "buttons",
  label: "Buttons",
  type: "list",
  max,
  itemLabel: "Button",
  fields: [t("label", "Label", { max: 60, required: true }), url("href", "Link", { required: true }), sel("style", "Style", [["primary", "Primary"], ["outline", "Outline"]])],
});

export const APP_SECTIONS = [
  ["founders", "Founder directory"],
  ["startups", "Startup directory"],
  ["mentors", "Mentor directory"],
  ["events", "Events browser"],
  ["opportunities", "Opportunities browser"],
  ["learn", "Learning Hub browser"],
  ["stories", "Stories list"],
  ["news", "News list"],
  ["campus", "Campus directory"],
  ["contact_form", "Contact form"],
] as const;
export type AppSection = (typeof APP_SECTIONS)[number][0];

export const SECTIONS: SectionDef[] = [
  // ── Page top
  {
    type: "hero",
    label: "Hero",
    description: "Large opening with headline, buttons, three figures and an optional live showcase of the platform.",
    category: "Page top",
    fields: [
      t("eyebrow", "Eyebrow", { max: 80 }),
      t("title", "Headline", { max: 120, required: true }),
      ta("body", "Text", { max: 300 }),
      t("primaryLabel", "Main button label", { max: 40 }),
      url("primaryHref", "Main button link"),
      t("secondaryLabel", "Second button label", { max: 40 }),
      url("secondaryHref", "Second button link"),
      { key: "stats", label: "Figures under the buttons", type: "list", max: 4, itemLabel: "Figure", fields: [t("value", "Value", { max: 12, i18n: false, required: true }), t("label", "Label", { max: 40, required: true })] },
      sel("showcase", "Right-hand side", [["live", "Live showcase (newest verified founder, next summit, clubs, a featured venture)"], ["image", "Image"], ["none", "Nothing"]]),
      { key: "image", label: "Image (when chosen)", type: "media", accept: "image" },
    ],
    defaults: { title: "New headline", showcase: "none", stats: [] },
  },
  {
    type: "page_header",
    label: "Page header",
    description: "Breadcrumb, eyebrow, title, text and buttons at the top of an inner page.",
    category: "Page top",
    fields: [
      t("eyebrow", "Eyebrow", { max: 80, help: "Awards pages can use {award.name}, {award.year} and {award.status}." }),
      t("title", "Title", { max: 160, required: true }),
      ta("body", "Text", { max: 400 }),
      bool("dark", "Dark green background"),
      buttons(3),
      sel("chips", "Chips under the text", [["none", "None"], ["story_categories", "Story categories (live)"]]),
    ],
    defaults: { title: "Page title", dark: false, buttons: [], chips: "none" },
  },
  // ── Text & layout
  {
    type: "feature_grid",
    label: "Feature grid",
    description: "A grid of icon cards: areas of work, principles, programmes or benefits.",
    category: "Text & layout",
    fields: [
      ...heading(),
      sel("layout", "Layout", [["tiles", "Joined tiles with numbers (home page style)"], ["cards", "Separate cards"], ["cards_side", "Cards with the icon beside the text"]]),
      sel("columns", "Columns on wide screens", [["2", "2"], ["3", "3"], ["4", "4"]]),
      bool("tinted", "Grey background band"),
      { key: "items", label: "Items", type: "list", max: 12, itemLabel: "Item", fields: [{ key: "icon", label: "Icon", type: "icon" }, t("title", "Title", { max: 80, required: true }), ta("body", "Text", { max: 300 }), t("tag", "Tag", { max: 30 }), url("href", "Link"), t("linkLabel", "Link label", { max: 40 })] },
    ],
    defaults: { layout: "cards", columns: "3", items: [] },
  },
  {
    type: "mission_vision",
    label: "Mission & vision",
    description: "Two statements side by side; the second on dark green.",
    category: "Text & layout",
    fields: [t("missionTitle", "First heading", { max: 40 }), ta("mission", "First statement", { max: 600, required: true }), t("visionTitle", "Second heading", { max: 40 }), ta("vision", "Second statement", { max: 600, required: true })],
    defaults: { missionTitle: "Mission", visionTitle: "Vision", mission: "", vision: "" },
  },
  {
    type: "numbered_list",
    label: "Numbered list",
    description: "A heading beside a two-column numbered list (objectives, commitments).",
    category: "Text & layout",
    fields: [t("eyebrow", "Eyebrow", { max: 80 }), t("title", "Title", { max: 160 }), { key: "items", label: "Items", type: "list", max: 20, itemLabel: "Item", fields: [t("text", "Text", { max: 300, required: true })] }],
    defaults: { items: [] },
  },
  {
    type: "steps",
    label: "Steps",
    description: "Numbered steps with a short explanation each.",
    category: "Text & layout",
    fields: [...heading(), { key: "items", label: "Steps", type: "list", max: 8, itemLabel: "Step", fields: [t("title", "Title", { max: 80, required: true }), ta("body", "Text", { max: 300 })] }, buttons(2)],
    defaults: { items: [] },
  },
  {
    type: "text",
    label: "Text block",
    description: "Rich text written in the editor (headings, lists, links, images).",
    category: "Text & layout",
    fields: [t("eyebrow", "Eyebrow", { max: 80 }), t("title", "Title", { max: 160 }), md("body", "Text", { required: true }), sel("width", "Width", [["narrow", "Reading width"], ["wide", "Full width"]]), bool("card", "Show inside a card")],
    defaults: { body: "", width: "narrow", card: false },
  },
  {
    type: "callout",
    label: "Callout",
    description: "A highlighted note with an icon.",
    category: "Text & layout",
    fields: [{ key: "icon", label: "Icon", type: "icon" }, t("title", "Title", { max: 120 }), md("body", "Text", { max: 2000, required: true }), sel("tone", "Style", [["brand", "Card"], ["info", "Information"], ["warning", "Warning"]])],
    defaults: { tone: "brand", body: "" },
  },
  {
    type: "table",
    label: "Table",
    description: "A simple table with up to four columns.",
    category: "Text & layout",
    fields: [
      t("title", "Title", { max: 160 }),
      { key: "columns", label: "Column headings", type: "list", max: 4, itemLabel: "Column", fields: [t("label", "Heading", { max: 60, required: true })] },
      { key: "rows", label: "Rows", type: "list", max: 50, itemLabel: "Row", fields: [t("c1", "Column 1", { max: 300 }), t("c2", "Column 2", { max: 300 }), t("c3", "Column 3", { max: 300 }), t("c4", "Column 4", { max: 300 })] },
    ],
    defaults: { columns: [], rows: [] },
  },
  {
    type: "cta",
    label: "Call to action",
    description: "Closing banner with a headline and buttons.",
    category: "Text & layout",
    fields: [t("title", "Headline", { max: 120, required: true }), ta("body", "Text", { max: 300 }), buttons(3), sel("style", "Style", [["dark", "Dark banner"], ["light", "Light card"]])],
    defaults: { title: "", buttons: [], style: "dark" },
  },
  {
    type: "contact",
    label: "Contact details",
    description: "Contact cards beside the contact form.",
    category: "Text & layout",
    fields: [{ key: "items", label: "Details", type: "list", max: 6, itemLabel: "Detail", fields: [{ key: "icon", label: "Icon", type: "icon" }, t("title", "Label", { max: 60, required: true }), t("value", "Value", { max: 200, required: true }), url("href", "Link (optional)")] }, bool("showForm", "Show the contact form")],
    defaults: { items: [], showForm: true },
  },
  // ── Live platform content
  { type: "founders", label: "Featured founders", description: "Founder cards from the directory.", category: "Live platform content", fields: [...heading({ link: true }), num("count", "How many", 2, 8), bool("verifiedOnly", "Verified founders only")], defaults: { count: 4, verifiedOnly: true } },
  { type: "startups", label: "Featured startups", description: "Venture cards from the directory.", category: "Live platform content", fields: [...heading({ link: true }), num("count", "How many", 2, 8), bool("featuredOnly", "Featured ventures only")], defaults: { count: 4, featuredOnly: true } },
  {
    type: "campus_network",
    label: "Campus network",
    description: "How clubs work, with live club counts by division.",
    category: "Live platform content",
    fields: [...heading(), { key: "steps", label: "Steps", type: "list", max: 5, itemLabel: "Step", fields: [t("title", "Title", { max: 60, required: true }), ta("body", "Text", { max: 200 })] }, buttons(2), bool("showChart", "Show clubs by division")],
    defaults: { steps: [], buttons: [], showChart: true },
  },
  { type: "programmes", label: "Programmes", description: "Programme cards from Website content → Programmes.", category: "Live platform content", fields: [...heading({ link: true }), sel("layout", "Layout", [["compact", "Four compact cards"], ["full", "Full cards with buttons"]])], defaults: { layout: "compact" } },
  { type: "events", label: "Upcoming events", description: "The next flagship event and upcoming events.", category: "Live platform content", fields: [...heading({ link: true }), bool("showFlagship", "Feature the next National Summit")], defaults: { showFlagship: true } },
  {
    type: "awards",
    label: "Awards overview",
    description: "Award text with the live timeline and categories.",
    category: "Live platform content",
    fields: [...heading(), buttons(2), bool("showTimeline", "Show timeline"), bool("showCategories", "Show categories")],
    defaults: { buttons: [], showTimeline: true, showCategories: true },
  },
  {
    type: "awards_details",
    label: "Awards details",
    description: "Timeline, categories, judging rubric, judging principles and Hall of Fame (live).",
    category: "Live platform content",
    fields: [
      t("categoriesTitle", "Categories heading", { max: 120 }),
      t("judgingTitle", "Judging heading", { max: 120 }),
      { key: "principles", label: "Judging principles", type: "list", max: 6, itemLabel: "Principle", fields: [{ key: "icon", label: "Icon", type: "icon" }, t("title", "Title", { max: 60, required: true }), ta("body", "Text", { max: 300 })] },
      t("hallTitle", "Hall of Fame heading", { max: 120 }),
    ],
    defaults: { principles: [] },
  },
  { type: "opportunities", label: "Open opportunities", description: "Open grants, programmes and jobs.", category: "Live platform content", fields: [...heading({ link: true }), num("count", "How many", 2, 8)], defaults: { count: 4 } },
  { type: "stories", label: "Latest stories", description: "One large story and two more.", category: "Live platform content", fields: heading({ link: true }), defaults: {} },
  { type: "news", label: "Latest news", description: "The newest news articles.", category: "Live platform content", fields: [...heading({ link: true }), num("count", "How many", 1, 12)], defaults: { count: 3 } },
  { type: "impact", label: "Live statistics", description: "Counts from member records.", category: "Live platform content", fields: [t("eyebrow", "Eyebrow", { max: 60 })], defaults: { eyebrow: "Impact" } },
  { type: "regional_network", label: "Regional network", description: "Every division, with its coordinator status.", category: "Live platform content", fields: [t("title", "Title", { max: 120 })], defaults: { title: "Regional network" } },
  { type: "verification_legend", label: "Verification statuses", description: "What each verification status means.", category: "Live platform content", fields: [], defaults: {} },
  // ── Modules
  { type: "team", label: "Team & advisory council", description: "People from Website content → Team.", category: "Modules", fields: [...heading(), t("emptyText", "Text when no one is listed yet", { max: 120 })], defaults: {} },
  { type: "partners", label: "Partners", description: "Logos from Website content → Partners.", category: "Modules", fields: [...heading(), t("emptyText", "Text when there are no partners yet", { max: 120 })], defaults: {} },
  { type: "testimonials", label: "Testimonials", description: "Quotes from Website content → Testimonials (consent recorded).", category: "Modules", fields: heading(), defaults: {} },
  {
    type: "faq",
    label: "Questions & answers",
    description: "Typed here, or taken from the FAQs module. Adds FAQ structured data for search engines.",
    category: "Modules",
    fields: [...heading(), sel("source", "Questions from", [["inline", "This section"], ["module", "FAQs module"]]), t("category", "FAQ category (module)", { max: 60, i18n: false }), { key: "items", label: "Questions", type: "list", max: 30, itemLabel: "Question", fields: [t("q", "Question", { max: 200, required: true }), md("a", "Answer", { max: 3000, required: true })] }],
    defaults: { source: "inline", items: [] },
  },
  { type: "block", label: "Reusable block", description: "A block from Website content → Reusable blocks.", category: "Modules", fields: [{ key: "blockId", label: "Block", type: "block", required: true }], defaults: {} },
  // ── Media
  { type: "image", label: "Image", description: "One image with a caption.", category: "Media", fields: [{ key: "media", label: "Image", type: "media", accept: "image", required: true }, t("caption", "Caption", { max: 200 }), sel("width", "Width", [["narrow", "Reading width"], ["wide", "Full width"]])], defaults: { width: "wide" } },
  { type: "video", label: "Video", description: "A YouTube or Vimeo video (privacy-enhanced player).", category: "Media", fields: [url("url", "YouTube or Vimeo address", { required: true }), t("title", "Title", { max: 120, required: true }), t("caption", "Caption", { max: 200 })], defaults: {} },
  { type: "document", label: "Document download", description: "A PDF from the Media library.", category: "Media", fields: [{ key: "media", label: "Document", type: "media", accept: "document", required: true }, t("label", "Link text", { max: 80, required: true }), ta("description", "Description", { max: 300 })], defaults: {} },
  { type: "gallery", label: "Photo gallery", description: "Photos from the Media library, by category.", category: "Media", fields: [...heading(), t("category", "Media category", { max: 60, i18n: false }), num("count", "How many", 3, 24)], defaults: { count: 9 } },
  // ── Built-in
  { type: "app", label: "Built-in feature", description: "A directory, browser or form from the platform.", category: "Built-in", system: true, fields: [sel("app", "Feature", APP_SECTIONS.map(([v, l]) => [v, l])), { key: "note", label: "Notice above it", type: "markdown", max: 1000, i18n: true }], defaults: { app: "founders" } },
];

export const sectionDef = (type: string) => SECTIONS.find((s) => s.type === type);

export type Section = { id: string; type: string; hidden?: boolean; data: Record<string, unknown> };
export type Seo = { title?: string; description?: string; shareTitle?: string; shareDescription?: string; shareImage?: string; canonical?: string; noindex?: boolean };

/** Workflow state of a page or article's pending edits. */
export type Workflow = "draft" | "in_review" | "approved" | "scheduled" | "published" | "archived";
export const WORKFLOW_LABELS: Record<Workflow, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

export type PageTemplate = "blank" | "information" | "programme" | "campaign";

/** Public (live) page as the website renders it. Never contains drafts or reviewer notes. */
export type PublicPage = { slug: string; title: string; sections: Section[]; seo: Seo; updatedAt: string };

export type NavItem = { id: string; label: string; label_bn?: string; href: string; parentId?: string | null; description?: string; description_bn?: string };

export type WebsiteSettings = {
  siteName: string;
  tagline: string;
  headerCtaLabel: string;
  headerCtaHref: string;
  footerTagline: string;
  footerNote: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  social: { facebook?: string; linkedin?: string; youtube?: string; instagram?: string; x?: string };
  brandColor: string;
  font: "inter" | "system" | "hind";
  seoTitleTemplate: string;
  seoDescription: string;
  seoShareImage?: string;
  blockIndexing: boolean;
  languageSwitch: boolean;
  maintenance: boolean;
  maintenanceMessage: string;
  requireApproval: boolean;
};

export const WEBSITE_DEFAULTS: WebsiteSettings = {
  siteName: "Youth Startup Bangladesh",
  tagline: "Where Young Ideas Become Ventures.",
  headerCtaLabel: "Join YSB",
  headerCtaHref: "/register",
  footerTagline: "An independent nonprofit initiative connecting young people, founders, ideas, businesses and opportunities across all 64 districts.",
  footerNote: "",
  contactEmail: "hello@ysb.example",
  contactPhone: "",
  address: "National Secretariat, Dhaka (address to be published)",
  social: {},
  brandColor: "#15803d",
  font: "inter",
  seoTitleTemplate: "%s · Youth Startup Bangladesh",
  seoDescription: "Connecting Bangladesh's next generation of entrepreneurs through community, mentorship, innovation, and opportunity.",
  blockIndexing: false,
  languageSwitch: true,
  maintenance: false,
  maintenanceMessage: "We're making improvements and will be back shortly.",
  requireApproval: true,
};

export type Announcement = { id: string; text: string; text_bn?: string; linkLabel?: string; href?: string; tone: "brand" | "info" | "warning" };

/** Fully resolved site chrome for the website (navigation, settings, active announcement). */
export type SiteChrome = { settings: WebsiteSettings; header: NavItem[]; footer: NavItem[]; announcement: Announcement | null };
