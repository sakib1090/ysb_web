import { describe, expect, it } from "vitest";
import { SECTIONS, defaultPages } from "@ysb/shared";
import { renderMarkdown, markdownToText } from "@ysb/core/cms/markdown";
import { cleanHref, cleanSection, cleanSections, cleanSeo, validateForPublish } from "@ysb/core/cms/sanitize";
import { transition, type WfPerms } from "@ysb/core/cms/workflow";
import { signPreview, verifyPreview } from "@ysb/core/cms/preview";

const ID = "64b7f0c2a1b2c3d4e5f60718";

describe("CMS Markdown", () => {
  it("never passes raw HTML or script URLs through", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [y](data:text/html,hi)');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toMatch(/href="(javascript|data):/i);
    expect(html).toContain("&lt;script&gt;");
  });
  it("opens external links safely and keeps site links in the tab", () => {
    const html = renderMarkdown("[a](https://example.org) [b](/events/) [c](mailto:hi@example.org)");
    expect(html).toContain('href="https://example.org" target="_blank" rel="noopener noreferrer"');
    expect(html).toMatch(/href="\/events\/"(?! target)/);
    expect(html).toContain('href="mailto:hi@example.org"');
  });
  it("only shows images from the media library", () => {
    expect(renderMarkdown("![logo](/api/v1/files/abc/)")).toContain('<img src="/api/v1/files/abc/" alt="logo"');
    expect(renderMarkdown("![t](https://tracker.example/p.gif)")).not.toContain("<img");
    expect(renderMarkdown("![t](//tracker.example/p.gif)")).not.toContain("<img");
  });
  it("makes plain-text excerpts", () => {
    expect(markdownToText("# Title\n\nSome **bold** [link](https://x.org).", 100)).toBe("Title Some bold link.");
  });
});

describe("CMS section cleaning", () => {
  it("drops unknown section types, fields and unsafe links", () => {
    expect(cleanSection({ type: "evil", data: {} })).toBeNull();
    const s = cleanSection({ type: "cta", data: { title: "  Join  ", style: "neon", extra: "x", buttons: [{ label: "Go", href: "javascript:alert(1)", style: "outline" }] } })!;
    expect(s.data.title).toBe("Join");
    expect(s.data.style).toBe("dark");
    expect(s.data).not.toHaveProperty("extra");
    expect((s.data.buttons as { href: string }[])[0].href).toBe("");
  });
  it("accepts only safe link forms", () => {
    for (const ok of ["https://a.org", "http://a.org", "/about/", "#top", "mailto:a@b.org", "tel:+8801"]) expect(cleanHref(ok)).toBe(ok);
    for (const bad of ["javascript:alert(1)", "//evil.org", "data:x", "vbscript:x", " java\nscript:x"]) expect(cleanHref(bad)).toBe("");
  });
  it("keeps Bangla text alongside English", () => {
    const s = cleanSection({ type: "page_header", data: { title: "About", title_bn: "আমাদের সম্পর্কে" } })!;
    expect(s.data.title_bn).toBe("আমাদের সম্পর্কে");
  });
  it("won't let editors add or remove built-in feature sections", () => {
    expect(cleanSection({ type: "app", data: { app: "founders" } })).toBeNull();
    const existing = cleanSections([], [])
      .concat([{ id: "sysfounders1", type: "app", hidden: false, data: { app: "founders", note: "" } }]);
    // Submitting without the directory puts it back; submitting it with another type keeps it a directory.
    const out = cleanSections([{ type: "text", data: { body: "Hi" } }], existing);
    expect(out.map((s) => s.type)).toEqual(["text", "app"]);
    const swapped = cleanSections([{ id: "sysfounders1", type: "text", hidden: true, data: { app: "founders" } }], existing);
    expect(swapped[0]).toMatchObject({ id: "sysfounders1", type: "app", hidden: true });
  });
  it("cleans SEO fields", () => {
    const seo = cleanSeo({ title: "x".repeat(200), canonical: "http://insecure.example", shareImage: "nope", noindex: "yes" });
    expect(seo.title?.length).toBe(70);
    expect(seo.canonical).toBe("");
    expect(seo.shareImage).toBe("");
    expect(seo.noindex).toBe(false);
  });
  it("blocks publishing when required fields are empty", () => {
    const hero = cleanSection({ type: "hero", data: {} })!;
    expect(validateForPublish("", [hero], cleanSeo({})).join(" ")).toMatch(/title/i);
  });
  it("ships starting content that passes its own rules", () => {
    for (const p of defaultPages()) {
      const cleaned = p.sections.map((s) => cleanSection(s, { allowSystem: true })).filter(Boolean);
      expect(cleaned.length, p.slug).toBe(p.sections.length);
      expect(validateForPublish(p.title, p.sections, cleanSeo(p.seo)), p.slug).toEqual([]);
    }
    expect(Object.keys(SECTIONS).length).toBeGreaterThan(30);
  });
});

describe("CMS publishing workflow", () => {
  const editor: WfPerms = { edit: true, review: false, publish: false };
  const reviewer: WfPerms = { edit: false, review: true, publish: false };
  const publisher: WfPerms = { edit: true, review: false, publish: true };
  const manager: WfPerms = { edit: true, review: true, publish: true };
  it("takes a page from draft through review to published", () => {
    let st = { workflow: "draft" as const, live: false, hasDraft: true };
    const a = transition(st, "submit", editor, true);
    expect(a).toMatchObject({ ok: true, workflow: "in_review" });
    expect(transition({ ...st, workflow: "in_review" }, "publish", editor, true).ok).toBe(false);
    expect(transition({ ...st, workflow: "in_review" }, "approve", reviewer, true)).toMatchObject({ ok: true, workflow: "approved" });
    expect(transition({ ...st, workflow: "approved" }, "publish", publisher, true)).toMatchObject({ ok: true, workflow: "published", live: true });
    st = { workflow: "draft", live: false, hasDraft: true };
    expect(transition(st, "schedule", publisher, true).ok).toBe(false);
  });
  it("needs approval before going live unless the setting is off or the publisher can review", () => {
    const st = { workflow: "draft" as const, live: false, hasDraft: true };
    expect(transition(st, "publish", publisher, true).ok).toBe(false);
    expect(transition(st, "publish", publisher, false).ok).toBe(true);
    expect(transition(st, "publish", manager, true).ok).toBe(true);
  });
  it("refuses actions without the permission", () => {
    const st = { workflow: "published" as const, live: true, hasDraft: false };
    expect(transition(st, "save", reviewer, true).ok).toBe(false);
    expect(transition(st, "unpublish", editor, true).ok).toBe(false);
    expect(transition(st, "archive", editor, true).ok).toBe(false);
    expect(transition(st, "publish", publisher, true)).toMatchObject({ ok: false, error: expect.stringMatching(/no changes/) });
  });
  it("sends edits back to draft so approvals cover exactly what goes live", () => {
    expect(transition({ workflow: "approved", live: true, hasDraft: true }, "save", editor, true)).toMatchObject({ ok: true, workflow: "draft", live: true });
  });
});

describe("CMS preview links", () => {
  it("round-trips, expires after 30 minutes and rejects tampering", () => {
    const now = Date.now();
    const t = signPreview("page", ID, now);
    expect(verifyPreview(t, now)).toMatchObject({ kind: "page", id: ID });
    expect(verifyPreview(t, now + 31 * 60_000)).toBeNull();
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ kind: "page", id: "ffffffffffffffffffffffff", exp: 9e9 })).toString("base64url");
    expect(verifyPreview(`${forged}.${sig}`, now)).toBeNull();
    expect(verifyPreview(`${body}.${sig.slice(0, -2)}xx`, now)).toBeNull();
    expect(verifyPreview("garbage", now)).toBeNull();
  });
});
