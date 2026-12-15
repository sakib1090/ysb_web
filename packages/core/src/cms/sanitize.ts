import { randomBytes } from "node:crypto";
import { ICONS, sectionDef, type FieldDef, type Section, type Seo } from "@ysb/shared";

/**
 * Server-side cleaning of CMS input. Only fields declared in the section registry are kept; text is trimmed and
 * capped; links must be site-relative, http(s), mailto or tel; icons come from a fixed list; media and block
 * references must be ids. `validate*` reports what must be fixed before something can go live (required fields,
 * video hosts) — drafts may be incomplete.
 */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const SAFE_HREF = /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i;
const ID24 = /^[a-f0-9]{24}$/;

export const newSectionId = () => randomBytes(6).toString("hex");

export function cleanText(v: unknown, max: number) {
  if (typeof v !== "string") return "";
  return v.replace(CONTROL, "").trim().slice(0, max);
}

export function cleanHref(v: unknown) {
  const s = cleanText(v, 500);
  if (!s) return "";
  return SAFE_HREF.test(s) ? s : "";
}

export const isVideoUrl = (u: string) => /^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|vimeo\.com\/\d+|player\.vimeo\.com\/video\/\d+)/i.test(u);

function cleanField(f: FieldDef, raw: Record<string, unknown>, out: Record<string, unknown>) {
  const v = raw[f.key];
  switch (f.type) {
    case "text":
    case "textarea":
    case "markdown": {
      const max = f.max ?? (f.type === "markdown" ? 20000 : f.type === "textarea" ? 600 : 200);
      out[f.key] = cleanText(v, max);
      if (f.i18n) {
        const bn = cleanText(raw[`${f.key}_bn`], max);
        if (bn) out[`${f.key}_bn`] = bn;
      }
      return;
    }
    case "url":
      out[f.key] = cleanHref(v);
      return;
    case "icon":
      out[f.key] = typeof v === "string" && (ICONS as readonly string[]).includes(v) ? v : "";
      return;
    case "select":
      out[f.key] = typeof v === "string" && f.options.some((o) => o.value === v) ? v : f.options[0]?.value;
      return;
    case "number": {
      const n = typeof v === "number" ? v : Number(v);
      out[f.key] = Number.isFinite(n) ? Math.min(f.max, Math.max(f.min, Math.round(n))) : f.min;
      return;
    }
    case "boolean":
      out[f.key] = v === true;
      return;
    case "media":
    case "block":
      out[f.key] = typeof v === "string" && ID24.test(v) ? v : "";
      return;
    case "list": {
      const arr = Array.isArray(v) ? v.slice(0, f.max) : [];
      out[f.key] = arr.map((item) => {
        const o: Record<string, unknown> = {};
        const src = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        for (const sub of f.fields) cleanField(sub, src, o);
        return o;
      });
      return;
    }
  }
}

export function cleanSection(raw: unknown, opts: { allowSystem?: boolean } = {}): Section | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const def = sectionDef(String(r.type ?? ""));
  if (!def) return null;
  if (def.system && !opts.allowSystem) return null;
  const data: Record<string, unknown> = {};
  const src = r.data && typeof r.data === "object" ? (r.data as Record<string, unknown>) : {};
  for (const f of def.fields) cleanField(f, src, data);
  const id = typeof r.id === "string" && /^[a-z0-9]{6,24}$/.test(r.id) ? r.id : newSectionId();
  return { id, type: def.type, hidden: r.hidden === true, data };
}

/**
 * Clean a full section list. System sections (directories, forms) can't be added, removed or changed in type
 * by editors: the ones already on the page are carried over from `existing` in their submitted position.
 */
export function cleanSections(raw: unknown, existing: Section[] = []): Section[] {
  const list = Array.isArray(raw) ? raw.slice(0, 60) : [];
  const systemById = new Map(existing.filter((s) => sectionDef(s.type)?.system).map((s) => [s.id, s]));
  const out: Section[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const id = item && typeof item === "object" ? String((item as Record<string, unknown>).id ?? "") : "";
    const sys = systemById.get(id);
    const s = sys ? { ...cleanSection({ ...(item as object), type: sys.type }, { allowSystem: true })!, id: sys.id } : cleanSection(item);
    if (!s || seen.has(s.id)) continue;
    seen.add(s.id);
    out.push(s);
  }
  // A system section left out of the submission is put back at the end: it can be hidden, never deleted.
  for (const [id, s] of systemById) if (!seen.has(id)) out.push(s);
  return out;
}

export function cleanSeo(raw: unknown): Seo {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Seo = {
    title: cleanText(r.title, 70),
    description: cleanText(r.description, 170),
    shareTitle: cleanText(r.shareTitle, 90),
    shareDescription: cleanText(r.shareDescription, 200),
    shareImage: typeof r.shareImage === "string" && ID24.test(r.shareImage) ? r.shareImage : "",
    canonical: /^https:\/\//i.test(String(r.canonical ?? "")) ? cleanText(r.canonical, 300) : "",
    noindex: r.noindex === true,
  };
  return out;
}

/** Problems that block publishing; each names the section and field so the editor can jump to it. */
export function validateForPublish(title: string, sections: Section[], seo: Seo): string[] {
  const problems: string[] = [];
  if (!title.trim()) problems.push("The page needs a title.");
  if (seo.title && seo.title.length > 65) problems.push("SEO title is longer than 65 characters; search engines will cut it.");
  if (seo.description && seo.description.length > 160) problems.push("Meta description is longer than 160 characters.");
  sections.forEach((s, i) => {
    const def = sectionDef(s.type);
    if (!def || s.hidden) return;
    const where = `Section ${i + 1} (${def.label})`;
    const check = (fields: FieldDef[], data: Record<string, unknown>, prefix: string) => {
      for (const f of fields) {
        const v = data[f.key];
        if ("required" in f && f.required && (v === "" || v === undefined || v === null)) problems.push(`${prefix}: "${f.label}" is required.`);
        if (f.type === "list") (Array.isArray(v) ? v : []).forEach((item, j) => check(f.fields, item as Record<string, unknown>, `${prefix}, ${f.itemLabel.toLowerCase()} ${j + 1}`));
      }
    };
    check(def.fields, s.data, where);
    if (s.type === "video" && s.data.url && !isVideoUrl(String(s.data.url))) problems.push(`${where}: only YouTube and Vimeo videos can be embedded.`);
  });
  return problems;
}
