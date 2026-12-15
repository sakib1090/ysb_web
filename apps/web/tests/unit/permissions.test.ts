import { describe, expect, it } from "vitest";
import { ADULT_ONLY_ROLES, ADMIN_GRANTED_ROLES, can, permissionsFor, PERMISSIONS } from "@ysb/core/auth/permissions";

describe("role permissions", () => {
  it("only national admins can verify, manage roles or read the audit log", () => {
    for (const p of ["verification.decide", "roles.manage", "audit.view", "settings.manage"] as const) {
      expect(can(["national_admin"], p)).toBe(true);
      for (const r of ["student", "founder", "mentor", "investor", "club_admin", "faculty", "district_coord", "division_coord", "ambassador", "cofounder"] as const) expect(can([r], p)).toBe(false);
    }
  });
  it("matches the admin permission matrix", () => {
    expect(can(["founder"], "business.create")).toBe(true);
    expect(can(["student"], "business.create")).toBe(false);
    expect(can(["club_admin"], "club.manage_members")).toBe(true);
    expect(can(["district_coord"], "campus.review_reports")).toBe(true);
    expect(can(["mentor"], "mentorship.respond")).toBe(true);
  });
  it("multiple roles combine", () => {
    const p = permissionsFor(["student", "founder"]);
    expect(p.has("business.create") && p.has("mentorship.request")).toBe(true);
  });
  it("national admin holds every permission", () => {
    expect(permissionsFor(["national_admin"]).size).toBe(Object.keys(PERMISSIONS).length);
  });
  it("safeguarding role lists", () => {
    expect(ADULT_ONLY_ROLES).toEqual(expect.arrayContaining(["mentor", "investor"]));
    expect(ADMIN_GRANTED_ROLES).toContain("national_admin");
  });
});
