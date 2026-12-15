import { describe, expect, it } from "vitest";
import { buildCsp, originsOf } from "@ysb/core/csp";
import { jsonLdHtml } from "@ysb/core/json-ld";
import { ADMIN_PERMISSIONS, ROLE_PERMISSIONS, isStaff } from "@ysb/core/auth/permissions";
import { STAFF_ROLES, type Role } from "@ysb/shared";
import { appEnv, demoAllowed } from "@ysb/core/env";

describe("Content-Security-Policy", () => {
  it("allows only nonce'd scripts in production", () => {
    const csp = buildCsp("abc123");
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  });
  it("adds storage origins for uploads and images", () => {
    const csp = buildCsp("n", { extraConnect: originsOf(["https://acc.r2.cloudflarestorage.com/x", "not a url"]), extraImg: ["https://cdn.example.org"] });
    expect(csp).toContain("connect-src 'self' https://acc.r2.cloudflarestorage.com");
    expect(csp).toContain("img-src 'self' data: blob: https://cdn.example.org");
  });
});

describe("JSON-LD output", () => {
  it("can't be used to close the script tag", () => {
    const out = jsonLdHtml({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("admin-only permissions (2FA step-up)", () => {
  it("covers verification, roles, users, audit, settings and website content but no member or coordinator permission", () => {
    for (const p of ["verification.decide", "roles.manage", "users.manage", "audit.view", "settings.manage", "moderation.manage", "content.edit", "content.publish", "media.upload", "settings.website"] as const) expect(ADMIN_PERMISSIONS).toContain(p);
    for (const [role, perms] of Object.entries(ROLE_PERMISSIONS)) {
      // Admin Panel staff roles hold admin-only permissions by design; everyone else holds none.
      if (STAFF_ROLES.includes(role as Role)) continue;
      for (const p of perms) expect(ADMIN_PERMISSIONS).not.toContain(p);
    }
    expect(ADMIN_PERMISSIONS).not.toContain("jury.evaluate");
  });
  it("only staff roles open the Admin Panel", () => {
    expect(isStaff(["founder", "club_admin", "district_coord", "division_coord"])).toBe(false);
    for (const r of STAFF_ROLES) expect(isStaff([r])).toBe(true);
  });
  it("lets editors draft but not publish; reviewers approve but neither edit nor publish", () => {
    expect(ROLE_PERMISSIONS.editor).toContain("content.edit");
    expect(ROLE_PERMISSIONS.editor).not.toContain("content.publish");
    expect(ROLE_PERMISSIONS.reviewer).toContain("content.review");
    expect(ROLE_PERMISSIONS.reviewer).not.toContain("content.edit");
    expect(ROLE_PERMISSIONS.reviewer).not.toContain("content.publish");
    expect(ROLE_PERMISSIONS.reviewer).not.toContain("settings.website");
    expect(ROLE_PERMISSIONS.media_manager).not.toContain("content.edit");
    for (const r of STAFF_ROLES.filter((x) => x !== "national_admin")) expect(ROLE_PERMISSIONS[r]).not.toContain("roles.manage");
  });
});

describe("environment guard", () => {
  it("never allows demo logins in production", () => {
    const saved = { ...process.env };
    try {
      process.env.DEMO_LOGIN_ENABLED = "true";
      process.env.APP_ENV = "production";
      expect(appEnv()).toBe("production");
      expect(demoAllowed()).toBe(false);
      process.env.APP_ENV = "staging";
      expect(demoAllowed()).toBe(true);
      delete process.env.APP_ENV;
      (process.env as Record<string, string>).NODE_ENV = "production";
      expect(demoAllowed()).toBe(false);
    } finally {
      process.env = saved;
    }
  });
});
