import { describe, expect, it } from "vitest";
import * as V from "@ysb/core/validators";

describe("validators", () => {
  it("rejects unknown fields (mass-assignment protection)", () => {
    const r = V.businessCreateSchema.safeParse({ name: "Acme", tagline: "Fresh food fast", description: "A long enough description of the business model.", category: "Agriculture", stage: "idea", model: "B2C", districtId: "dhaka", founded: 2024, products: [], verification: "verified" });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("verification");
  });
  it("accepts a valid business and trims input", () => {
    const r = V.businessCreateSchema.parse({ name: "  Acme  ", tagline: "Fresh food fast", description: "A long enough description of the business model.", category: "Agriculture", stage: "seed", model: "B2C", districtId: "sylhet", founded: 2024, products: ["Box"] });
    expect(r.name).toBe("Acme");
  });
  it("rejects unknown districts and future founding years", () => {
    expect(V.businessUpdateSchema.safeParse({ districtId: "atlantis" }).success).toBe(false);
    expect(V.businessUpdateSchema.safeParse({ founded: new Date().getFullYear() + 1 }).success).toBe(false);
  });
  it("profile updates cannot set verification or roles", () => {
    expect(V.profileSchema.safeParse({ headline: "Founder of things", verification: "verified" }).success).toBe(false);
    expect(V.preferencesSchema.safeParse({ roles: ["national_admin"] }).success).toBe(false);
  });
  it("registration requires accepted terms and a valid email", () => {
    expect(V.registerSchema.safeParse({ name: "A B", email: "bad", password: "longenough", dateOfBirth: "2000-01-01", acceptTerms: true }).success).toBe(false);
    expect(V.registerSchema.safeParse({ name: "A B", email: "a@b.co", password: "longenough", dateOfBirth: "2000-01-01", acceptTerms: false }).success).toBe(false);
    expect(V.registerSchema.parse({ name: "A B", email: "A@B.CO", password: "longenough", dateOfBirth: "2000-01-01", acceptTerms: true }).email).toBe("a@b.co");
  });
  it("school club applications need institutional approval and a safeguarding lead", () => {
    const base = { institution: "Test School", type: "School" as const, districtId: "dhaka", clubName: "Young Founders", organiser: "Student council", advisor: "Ms. Akter", motivation: "We want to run a market day for students.", minorsInvolved: true };
    expect(V.campusApplicationSchema.safeParse(base).success).toBe(false);
    expect(V.campusApplicationSchema.safeParse({ ...base, institutionalApproval: true, safeguardingConfirmed: true }).success).toBe(true);
  });
  it("strips control characters from free text", () => {
    expect(V.ideaSchema.parse({ title: "Idea\u0007 one", problem: "A problem described well enough.", stage: "Idea" }).title).toBe("Idea one");
  });
  it("jury scores are bounded 0–10", () => {
    expect(V.evaluationSchema.safeParse({ scores: { Impact: 11 }, coiConfirmed: true }).success).toBe(false);
    expect(V.evaluationSchema.safeParse({ scores: { Impact: 9 }, coiConfirmed: true }).success).toBe(true);
  });
});
