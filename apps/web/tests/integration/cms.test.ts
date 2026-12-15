/**
 * Website CMS and Admin Panel sessions against a real MongoDB (skipped without DATABASE_URL).
 * Covers: roles and permissions, draft → review → approve → publish, drafts never leaking to the public site,
 * scheduling, revisions, signed previews, menus, settings, collections (testimonial consent),
 * and the Admin Panel's separate sessions with two-factor.
 *
 *   DATABASE_URL="mongodb+srv://…" npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { call, type Handler } from "./helpers";
import { closeDb, getDb } from "@ysb/core/db/client";
import { seed } from "@ysb/core/db/seed";
import { getChrome, getPreview, getPublicPage, loadPageModules } from "@ysb/core/services/content";
import { publishDue } from "@ysb/core/services/cms";
import { base32Decode, base32Encode, currentStep, hotp } from "@ysb/core/auth/totp";

import * as demoLogin from "@/app/api/v1/auth/demo-login/route";
import * as mfaSetup from "@/app/api/v1/auth/2fa/setup/route";
import * as mfaEnable from "@/app/api/v1/auth/2fa/enable/route";
import * as webSession from "@/app/api/v1/auth/session/route";
import * as cmsR from "@admin/app/api/v1/admin/cms/[...path]/route";
import * as adminLogin from "@admin/app/api/v1/auth/login/route";
import * as adminSession from "@admin/app/api/v1/auth/session/route";
import * as adminVerify from "@admin/app/api/v1/auth/2fa/verify/route";

const H = (h: unknown) => h as Handler;
const enabled = !!process.env.DATABASE_URL;

/** Call the CMS dispatcher: cms("GET", "pages") → /api/v1/admin/cms/pages/ */
const cms = (method: string, path: string, token: string, body?: unknown) =>
  call(H((cmsR as Record<string, unknown>)[method]), method, { token, body, path: `/admin/cms/${path}/`, params: { path: path.split("/") } as never });

describe.skipIf(!enabled)("Website CMS and Admin Panel", () => {
  const T: Record<string, string> = {};
  const secrets: Record<string, string> = {};
  const staff = async (key: string, email: string) => {
    const r = await call(H(demoLogin.POST), "POST", { body: { email } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    T[key] = r.body.data.token;
    // Staff permissions need two-factor: enrol like a person would.
    const setup = await call(H(mfaSetup.POST), "POST", { token: T[key], body: { password: "demo1234" } });
    expect(setup.status, JSON.stringify(setup.body)).toBe(200);
    secrets[key] = base32Encode(base32Decode(setup.body.data.secret));
    const en = await call(H(mfaEnable.POST), "POST", { token: T[key], body: { code: hotp(secrets[key], currentStep()) } });
    expect(en.status, JSON.stringify(en.body)).toBe(200);
  };

  beforeAll(async () => {
    process.env.DATABASE_NAME = `ysb_test_cms_${Date.now()}`;
    delete process.env.YSB_APP;
    const db = await getDb();
    await seed(db, { password: "demo1234" });
    await staff("webadmin", "webadmin@demo.ysb");
    await staff("editor", "editor@demo.ysb");
    await staff("reviewer", "reviewer@demo.ysb");
    await staff("media", "media@demo.ysb");
    const s = await call(H(demoLogin.POST), "POST", { body: { email: "tanvir@demo.ysb" } });
    T.student = s.body.data.token;
  });

  afterAll(async () => {
    delete process.env.YSB_APP;
    if (!enabled) return;
    const db = await getDb();
    if (db.databaseName.startsWith("ysb_test_")) await db.dropDatabase();
    await closeDb();
  });

  it("starts with the built-in pages, menus and settings", async () => {
    const pages = await cms("GET", "pages", T.editor);
    expect(pages.status, JSON.stringify(pages.body)).toBe(200);
    const slugs = pages.body.data.filter((p: { system: boolean }) => p.system).map((p: { slug: string }) => p.slug);
    for (const s of ["home", "about", "programs", "contact", "awards", "news"]) expect(slugs).toContain(s);
    const home = await getPublicPage("home", true);
    expect(home?.sections.some((s) => s.type === "hero")).toBe(true);
    const chrome = await getChrome();
    expect(chrome.header.length).toBeGreaterThan(3);
    expect(chrome.settings.requireApproval).toBe(true);
  });

  it("keeps members and logged-out visitors out", async () => {
    expect((await cms("GET", "pages", T.student)).status).toBe(403);
    expect((await call(H(cmsR.GET), "GET", { path: "/admin/cms/pages/", params: { path: ["pages"] } as never })).status).toBe(401);
    expect((await cms("GET", "nope", T.editor)).status).toBe(404);
    expect((await cms("PATCH", "pages", T.editor)).status).toBe(405);
  });

  it("takes a page from draft to review to published, cleaning unsafe input", async () => {
    const c = await cms("POST", "pages", T.editor, { title: "Climate Founders Fellowship", template: "programme" });
    expect(c.status, JSON.stringify(c.body)).toBe(200);
    const id = c.body.data.id;
    T.page = id;
    const edit = await cms("GET", `pages/${id}`, T.editor);
    const sections = edit.body.data.content.sections;
    expect(sections.length).toBeGreaterThan(2);
    sections.push({ type: "cta", data: { title: "Apply", buttons: [{ label: "Go", href: "javascript:alert(1)" }] } });
    sections.push({ type: "app", data: { app: "founders" } }); // editors can't add built-in features
    sections.push({ type: "made-up", data: {} });
    const saved = await cms("PUT", `pages/${id}`, T.editor, { sections });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const after = saved.body.data.content.sections;
    expect(after.some((s: { type: string }) => s.type === "app" || s.type === "made-up")).toBe(false);
    expect(after.at(-1).data.buttons[0].href).toBe("");

    // Editors can't publish; reviewers can't edit or publish.
    expect((await cms("POST", `pages/${id}/action`, T.editor, { action: "publish" })).status).toBe(403);
    expect((await cms("PUT", `pages/${id}`, T.reviewer, { title: "Hijack" })).status).toBe(403);
    const sub = await cms("POST", `pages/${id}/action`, T.editor, { action: "submit" });
    expect(sub.body.data.workflow).toBe("in_review");
    expect((await cms("GET", "review-count", T.reviewer)).body.data.count).toBeGreaterThanOrEqual(1);
    const ret = await cms("POST", `pages/${id}/action`, T.reviewer, { action: "return", note: "Add the deadline." });
    expect(ret.body.data).toMatchObject({ workflow: "draft", reviewNote: "Add the deadline." });
    await cms("POST", `pages/${id}/action`, T.editor, { action: "submit" });
    const ok = await cms("POST", `pages/${id}/action`, T.reviewer, { action: "approve" });
    expect(ok.body.data.workflow).toBe("approved");
    expect(await getPublicPage(ok.body.data.slug, false)).toBeNull();
    const pub = await cms("POST", `pages/${id}/action`, T.webadmin, { action: "publish" });
    expect(pub.status, JSON.stringify(pub.body)).toBe(200);
    expect(pub.body.data).toMatchObject({ workflow: "published", live: true, version: 1 });
    const live = await getPublicPage(pub.body.data.slug, false);
    expect(live?.title).toBe("Climate Founders Fellowship");
    T.slug = pub.body.data.slug;
  });

  it("never shows unpublished edits on the website", async () => {
    await cms("PUT", `pages/${T.page}`, T.editor, { title: "Secret new title" });
    expect((await getPublicPage(T.slug, false))?.title).toBe("Climate Founders Fellowship");
    const e = await cms("GET", `pages/${T.page}`, T.editor);
    expect(e.body.data).toMatchObject({ workflow: "draft", live: true, pendingChanges: true });
    // A signed preview shows the draft; a tampered one doesn't.
    const link = await cms("POST", `pages/${T.page}/preview`, T.editor);
    const token = String(link.body.data.url).split("/preview/")[1].replace(/\/$/, "");
    const p = await getPreview(token);
    expect(p && p.kind === "page" && p.page.title).toBe("Secret new title");
    expect(await getPreview(token.slice(0, -3) + "abc")).toBeNull();
  });

  it("keeps versions and restores one as a draft", async () => {
    const pub = await cms("POST", `pages/${T.page}/action`, T.webadmin, { action: "publish" });
    expect(pub.status, JSON.stringify(pub.body)).toBe(200);
    const revs = await cms("GET", `pages/${T.page}/revisions`, T.editor);
    expect(revs.body.data.length).toBeGreaterThanOrEqual(1);
    const first = revs.body.data.find((r: { title: string }) => r.title === "Climate Founders Fellowship");
    expect(first, JSON.stringify(revs.body.data)).toBeTruthy();
    const r = await cms("POST", `revisions/${first.id}/restore`, T.editor);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const e = await cms("GET", `pages/${T.page}`, T.editor);
    expect(e.body.data.content.title).toBe("Climate Founders Fellowship");
    expect((await getPublicPage(T.slug, false))?.title).toBe("Secret new title");
  });

  it("publishes scheduled changes when they're due", async () => {
    expect((await cms("POST", `pages/${T.page}/action`, T.webadmin, { action: "schedule", at: new Date(Date.now() - 60_000).toISOString() })).status).toBe(400);
    const s = await cms("POST", `pages/${T.page}/action`, T.webadmin, { action: "schedule", at: new Date(Date.now() + 3600_000).toISOString() });
    expect(s.body.data.workflow).toBe("scheduled");
    const db = await getDb();
    await db.collection("site_pages").updateOne({ _id: new (await import("mongodb")).ObjectId(T.page) }, { $set: { scheduledAt: new Date(Date.now() - 1000) } });
    expect((await publishDue()).published).toBeGreaterThanOrEqual(1);
    expect((await getPublicPage(T.slug, false))?.title).toBe("Climate Founders Fellowship");
  });

  it("protects built-in pages and live pages from deletion", async () => {
    const pages = (await cms("GET", "pages", T.webadmin)).body.data;
    const home = pages.find((p: { slug: string; system: boolean }) => p.slug === "home" && p.system);
    expect((await cms("POST", `pages/${home.id}/action`, T.webadmin, { action: "unpublish" })).status).toBe(400);
    expect((await cms("DELETE", `pages/${home.id}`, T.webadmin)).status).toBe(400);
    expect((await cms("DELETE", `pages/${T.page}`, T.webadmin)).status).toBe(400);
    expect((await cms("DELETE", `pages/${T.page}`, T.editor)).status).toBe(403);
  });

  it("runs news through the same workflow", async () => {
    const c = await cms("POST", "articles/news", T.editor, { title: "Applications open for the 2027 Summit" });
    const id = c.body.data.id;
    const s = await cms("PUT", `articles/news/${id}`, T.editor, { excerpt: "Register by March.", bodyMd: "## Dates\n\n<script>x</script>Apply [here](/events).", category: "Events" });
    expect(s.status, JSON.stringify(s.body)).toBe(200);
    await cms("POST", `articles/news/${id}/action`, T.editor, { action: "submit" });
    await cms("POST", `articles/news/${id}/action`, T.reviewer, { action: "approve" });
    const p = await cms("POST", `articles/news/${id}/action`, T.webadmin, { action: "publish" });
    expect(p.body.data.live).toBe(true);
    expect((await cms("GET", "articles/bogus", T.editor)).status).toBe(404);
  });

  it("lets only publishers change menus, and cleans links", async () => {
    const items = [{ id: "abcd1234", label: "Home", href: "/" }, { id: "efgh5678", label: "Bad", href: "javascript:alert(1)" }, { id: "ijkl9012", label: "Child", href: "/events", parentId: "missing" }];
    expect((await cms("PUT", "navigation/header", T.editor, { items })).status).toBe(403);
    const r = await cms("PUT", "navigation/header", T.webadmin, { items });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.data[1].href).toBe("#");
    expect(r.body.data[2].parentId).toBeNull();
    expect((await getChrome()).header.map((i) => i.label)).toEqual(["Home", "Bad", "Child"]);
    expect((await cms("GET", "navigation/sidebar", T.webadmin)).status).toBe(404);
  });

  it("validates website settings and reserves the approval rule for platform admins", async () => {
    expect((await cms("PUT", "settings", T.editor, { siteName: "X" })).status).toBe(403);
    expect((await cms("PUT", "settings", T.webadmin, { brandColor: "red; background:url(x)" })).status).toBe(400);
    expect((await cms("PUT", "settings", T.webadmin, { requireApproval: false })).status).toBe(403);
    const ok = await cms("PUT", "settings", T.webadmin, { brandColor: "#0f766e", contactPhone: "+880 1700 000000" });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect((await getChrome()).settings.brandColor).toBe("#0f766e");
  });

  it("requires recorded consent before a testimonial goes live", async () => {
    const c = await cms("POST", "modules/testimonials", T.webadmin, { quote: "YSB helped me find my first mentor.", name: "Test Person", publish: "Published" });
    expect(c.status).toBe(400);
    const d = await cms("POST", "modules/testimonials", T.webadmin, { quote: "YSB helped me find my first mentor.", name: "Test Person", publish: "Published", consent: { recorded: true, note: "Signed form" } });
    expect(d.status, JSON.stringify(d.body)).toBe(200);
    const mods = await loadPageModules([{ id: "t1", type: "testimonials", data: {} }]);
    expect(mods.testimonials.map((t) => t.name)).toContain("Test Person");
    expect((await cms("POST", "modules/faqs", T.editor, { question: "Is it free?", answer: "Yes.", publish: "Published" })).status).toBe(403);
    expect((await cms("POST", "modules/faqs", T.editor, { question: "Is it free?", answer: "Yes." })).status).toBe(200);
  });

  it("refuses media uploads until storage is configured", async () => {
    const r = await cms("POST", "media/upload", T.media, { name: "photo.jpg", type: "image/jpeg", size: 1000 });
    expect(r.status).toBe(503);
    expect((await cms("POST", "media/upload", T.reviewer, { name: "photo.jpg", type: "image/jpeg", size: 1000 })).status).toBe(403);
  });

  it("gives the Admin Panel its own sessions, for staff only, behind two-factor", async () => {
    process.env.YSB_APP = "admin";
    try {
      const script = { "x-ysb-client": "script" };
      const member = await call(H(adminLogin.POST), "POST", { body: { email: "tanvir@demo.ysb", password: "demo1234" }, headers: script });
      expect(member.status).toBe(403);
      const login = await call(H(adminLogin.POST), "POST", { body: { email: "editor@demo.ysb", password: "demo1234" }, headers: script });
      expect(login.status, JSON.stringify(login.body)).toBe(200);
      const admin = login.body.data.token as string;
      expect((await call(H(adminSession.GET), "GET", { token: admin })).body.data.me.roles).toContain("editor");
      // Website sessions don't open the Admin Panel.
      expect((await call(H(adminSession.GET), "GET", { token: T.editor })).body.data.me).toBeNull();
      expect((await cms("GET", "pages", T.editor)).status).toBe(401);
      // A new admin session needs the authenticator code before any content API works.
      const gated = await cms("GET", "pages", admin);
      expect(gated.status).toBe(403);
      expect(gated.body.error?.code).toBe("mfa_required");
      const v = await call(H(adminVerify.POST), "POST", { token: admin, body: { code: hotp(secrets.editor, currentStep() + 1) } });
      expect(v.status, JSON.stringify(v.body)).toBe(200);
      expect((await cms("GET", "pages", admin)).status).toBe(200);
      T.adminToken = admin;
    } finally {
      delete process.env.YSB_APP;
    }
    // And Admin Panel sessions don't work on the website.
    expect((await call(H(webSession.GET), "GET", { token: T.adminToken })).body.data.me ?? null).toBeNull();
  });
});
