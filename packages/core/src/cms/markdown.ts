import MarkdownIt from "markdown-it";

/**
 * Markdown → HTML for CMS text. Raw HTML is never rendered (it is shown as text), so stored content can't carry
 * scripts, iframes or event handlers. Links are limited to http(s), mailto, tel and site-relative addresses;
 * images to site-relative addresses (the media library), so pages never load third-party trackers. External links open in a new tab with rel="noopener noreferrer".
 */
const md = new MarkdownIt({ html: false, linkify: true, typographer: true, breaks: false });

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
const SAFE_IMG = /^\/(?!\/)/;
md.validateLink = (url: string) => {
  const u = url.trim();
  return SAFE_LINK.test(u) || SAFE_IMG.test(u);
};

const defaultLink = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const href = String(tokens[idx].attrGet("href") ?? "");
  if (/^https?:\/\//i.test(href)) {
    tokens[idx].attrSet("target", "_blank");
    tokens[idx].attrSet("rel", "noopener noreferrer");
  }
  return defaultLink(tokens, idx, options, env, self);
};
md.renderer.rules.image = (tokens, idx) => {
  const t = tokens[idx];
  const src = String(t.attrGet("src") ?? "");
  if (!SAFE_IMG.test(src)) return "";
  const alt = md.utils.escapeHtml(t.content || "");
  return `<img src="${md.utils.escapeHtml(src)}" alt="${alt}" loading="lazy" decoding="async">`;
};

export function renderMarkdown(text: string | undefined | null): string {
  if (!text) return "";
  return md.render(text);
}

/** Plain text for excerpts, meta descriptions and search. */
export function markdownToText(text: string | undefined | null, max = 300): string {
  if (!text) return "";
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
}
