import { describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { founderOut, businessOut, eventOut } from "@ysb/core/services/serialize";
import { demoCatalog } from "@ysb/shared";

const now = new Date("2026-01-01T00:00:00Z");
describe("serializers", () => {
  it("applies founder privacy on the server", () => {
    const f = founderOut(
      { _id: new ObjectId(), userId: new ObjectId(), slug: "a-b", name: "A B", headline: "h", bio: "b", districtId: "dhaka", institution: "Uni", education: "BSc", founderType: "Solo founder", skills: [], interests: [], languages: [], achievements: [], verification: "verified", joined: "2026-01-01", createdAt: now, updatedAt: now },
      ["x"],
      { showEducation: false, showBusinesses: false },
    );
    expect(f.education).toBe("");
    expect(f.institution).toBe("");
    expect(f.businessIds).toEqual([]);
  });
  it("exposes ObjectIds as hex strings and never internal fields", () => {
    const id = new ObjectId();
    const b = businessOut({ _id: id, slug: "s", name: "N", tagline: "t", description: "d", category: "c", industry: "i", model: "B2B", stage: "idea", districtId: "dhaka", founded: 2024, founderIds: [id], ownerUserId: id, team: [], products: [], targetMarket: "", achievements: [], verification: "pending", createdAt: now, updatedAt: now });
    expect(b.id).toBe(id.toHexString());
    expect(b.founderIds).toEqual([id.toHexString()]);
    expect(Object.keys(b)).not.toContain("ownerUserId");
  });
  it("adds live registrations to the pre-platform base", () => {
    const e = eventOut({ ...demoCatalog().events[0], _id: new ObjectId(), registeredBase: 10, liveRegistered: 2, status: "Published", createdAt: now, updatedAt: now } as never, 2);
    expect(e.registered).toBe(12);
  });
  it("demo catalog (offline build/seed) has every section", () => {
    const c = demoCatalog();
    for (const k of ["founders", "businesses", "mentors", "events", "opportunities", "learning", "stories", "news", "awardCategories"] as const) expect(c[k].length).toBeGreaterThan(0);
  });
});
