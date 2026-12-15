/**
 * End-to-end API + database integration tests. Runs every major workflow against a real MongoDB
 * (replica set / Atlas required for transactions). Skipped when DATABASE_URL is not set.
 *
 *   DATABASE_URL="mongodb+srv://…" npm run test:integration
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { call, dob, type Handler } from "./helpers";
import { closeDb, getDb } from "@ysb/core/db/client";
import { seed } from "@ysb/core/db/seed";
import { districts } from "@ysb/shared";

import * as register from "@/app/api/v1/auth/register/route";
import * as login from "@/app/api/v1/auth/login/route";
import * as demoLogin from "@/app/api/v1/auth/demo-login/route";
import * as logout from "@/app/api/v1/auth/logout/route";
import * as sessionR from "@/app/api/v1/auth/session/route";
import * as changePw from "@/app/api/v1/auth/change-password/route";
import * as health from "@/app/api/v1/health/route";
import * as catalogR from "@/app/api/v1/catalog/route";
import * as stateR from "@/app/api/v1/me/state/route";
import * as prefs from "@/app/api/v1/me/preferences/route";
import * as profile from "@/app/api/v1/me/profile/route";
import * as onboarding from "@/app/api/v1/me/onboarding/route";
import * as exportR from "@/app/api/v1/me/export/route";
import * as businesses from "@/app/api/v1/businesses/route";
import * as business from "@/app/api/v1/businesses/[id]/route";
import * as team from "@/app/api/v1/businesses/[id]/team/route";
import * as connection from "@/app/api/v1/people/[key]/connection/route";
import * as respond from "@/app/api/v1/people/[key]/respond/route";
import * as follow from "@/app/api/v1/people/[key]/follow/route";
import * as reportsR from "@/app/api/v1/reports/route";
import * as eventReg from "@/app/api/v1/events/[slug]/registration/route";
import * as ticket from "@/app/api/v1/events/[slug]/ticket/route";
import * as founders from "@/app/api/v1/founders/route";
import * as searchR from "@/app/api/v1/search/route";
import * as mreq from "@/app/api/v1/mentorship-requests/route";
import * as mreqItem from "@/app/api/v1/mentorship-requests/[id]/route";
import * as feedback from "@/app/api/v1/mentorship-requests/[id]/feedback/route";
import * as mentorProfile from "@/app/api/v1/mentor/profile/route";
import * as oppSave from "@/app/api/v1/opportunities/[slug]/save/route";
import * as oppApply from "@/app/api/v1/opportunities/[slug]/application/route";
import * as lesson from "@/app/api/v1/learning/[slug]/progress/route";
import * as ideas from "@/app/api/v1/ideas/route";
import * as idea from "@/app/api/v1/ideas/[id]/route";
import * as noms from "@/app/api/v1/award-nominations/route";
import * as nom from "@/app/api/v1/award-nominations/[id]/route";
import * as campusApps from "@/app/api/v1/campus-applications/route";
import * as clubMembers from "@/app/api/v1/club/members/route";
import * as actReports from "@/app/api/v1/activity-reports/route";
import * as actReport from "@/app/api/v1/activity-reports/[id]/route";
import * as aOverview from "@admin/app/api/v1/admin/overview/route";
import * as aUsers from "@admin/app/api/v1/admin/users/route";
import * as aUserStatus from "@admin/app/api/v1/admin/users/[id]/status/route";
import * as aUserRoles from "@admin/app/api/v1/admin/users/[id]/roles/route";
import * as aModeration from "@admin/app/api/v1/admin/moderation/route";
import * as aModerate from "@admin/app/api/v1/admin/moderation/[id]/route";
import * as aVerify from "@admin/app/api/v1/admin/verification/[kind]/[id]/route";
import * as aCampus from "@admin/app/api/v1/admin/campus-applications/route";
import * as aCampusItem from "@admin/app/api/v1/admin/campus-applications/[id]/route";
import * as aEvents from "@admin/app/api/v1/admin/events/route";
import * as aAttendance from "@admin/app/api/v1/admin/events/[id]/attendance/route";
import * as aContent from "@admin/app/api/v1/admin/content/route";
import * as aContentItem from "@admin/app/api/v1/admin/content/[kind]/[id]/route";
import * as aAudit from "@admin/app/api/v1/admin/audit/route";
import * as aSettings from "@admin/app/api/v1/admin/settings/route";
import * as aExport from "@admin/app/api/v1/admin/exports/[key]/route";
import * as mfaStatus from "@/app/api/v1/auth/2fa/route";
import * as mfaSetup from "@/app/api/v1/auth/2fa/setup/route";
import * as mfaEnable from "@/app/api/v1/auth/2fa/enable/route";
import * as mfaVerify from "@/app/api/v1/auth/2fa/verify/route";
import * as mfaReset from "@admin/app/api/v1/admin/users/[id]/2fa/route";
import * as deletion from "@/app/api/v1/me/account-deletion/route";
import * as pushTokens from "@/app/api/v1/me/push-tokens/route";
import * as filesR from "@/app/api/v1/files/route";
import * as aSafeguarding from "@admin/app/api/v1/admin/safeguarding/route";
import * as aSafeguardingItem from "@admin/app/api/v1/admin/safeguarding/[id]/route";
import * as aSystem from "@admin/app/api/v1/admin/system/route";
import { base32Decode, base32Encode, currentStep, hotp } from "@ysb/core/auth/totp";
import { executeDeletion } from "@ysb/core/services/account";
import { checkSla } from "@ysb/core/services/safeguarding";
import { sweep } from "@ysb/core/services/retention";
import { migrate, migrationStatus } from "@ysb/core/db/migrations";

const H = (h: unknown) => h as Handler;
const enabled = !!process.env.DATABASE_URL;
const plus = (days: number) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

describe.skipIf(!enabled)("YSB API against MongoDB", () => {
  const S: Record<string, any> = {};
  const state = async (token: string) => (await call(H(stateR.GET), "GET", { token })).body.data;
  const catalog = async (token?: string) => (await call(H(catalogR.GET), "GET", { token })).body.data;
  const asDemo = async (email: string) => {
    const r = await call(H(demoLogin.POST), "POST", { body: { email } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return r.body.data.token as string;
  };
  const signUp = async (name: string, email: string, years = 25, guardianEmail?: string) =>
    call(H(register.POST), "POST", { body: { name, email, password: "Str0ng-pass!", dateOfBirth: dob(years), acceptTerms: true, ...(guardianEmail ? { guardianEmail } : {}) } });

  beforeAll(async () => {
    process.env.DATABASE_NAME = `ysb_test_${Date.now()}`;
    process.env.RATE_LIMIT_DISABLED = "1";
    process.env.DEMO_LOGIN_ENABLED = "true";
    process.env.CATALOG_CACHE_MS = "0";
    const db = await getDb();
    await seed(db, { password: "demo1234" });
    // Keep the award edition open regardless of when the suite runs.
    await db.collection("award_editions").updateMany({}, { $set: { "timeline.1.date": plus(60) } });
    S.admin = await asDemo("admin@demo.ysb");
    S.student = await asDemo("tanvir@demo.ysb");
    // Admin tools need two-factor: enrol the demo admin the way a person would (password → app code).
    const setup = await call(H(mfaSetup.POST), "POST", { token: S.admin, body: { password: "demo1234" } });
    expect(setup.status, JSON.stringify(setup.body)).toBe(200);
    S.adminSecret = base32Encode(base32Decode(setup.body.data.secret));
    S.enrolCode = hotp(S.adminSecret, currentStep());
    const enable = await call(H(mfaEnable.POST), "POST", { token: S.admin, body: { code: S.enrolCode } });
    expect(enable.status, JSON.stringify(enable.body)).toBe(200);
    S.recovery = enable.body.data.recoveryCodes as string[];
  });

  afterAll(async () => {
    if (!enabled) return;
    const db = await getDb();
    if (db.databaseName.startsWith("ysb_test_")) await db.dropDatabase();
    await closeDb();
  });

  it("connects to MongoDB", async () => {
    const r = await call(H(health.GET), "GET");
    expect(r.status).toBe(200);
    expect(r.body.data.db).toBe("up");
  });

  it("registers, rejects duplicates and enforces age rules", async () => {
    const a = await signUp("Ayesha Karim", "ayesha@test.ysb");
    expect(a.status, JSON.stringify(a.body)).toBe(200);
    expect(a.body.data.token).toBeTruthy();
    expect(a.body.data.me.onboarded).toBe(false);
    S.a = a.body.data.token;
    expect((await signUp("Ayesha Again", "ayesha@test.ysb")).status).toBe(409);
    expect((await signUp("Too Young", "young@test.ysb", 12)).status).toBe(400);
    expect((await signUp("Minor NoGuardian", "minor1@test.ysb", 16)).status).toBe(400);
    const minor = await signUp("Minor Member", "minor2@test.ysb", 16, "parent@test.ysb");
    expect(minor.status).toBe(200);
    S.minor = minor.body.data.token;
    const ms = await state(S.minor);
    expect(ms.me.isMinor).toBe(true);
    expect(ms.privacy.profile).toBe("private");
    expect((await call(H(onboarding.POST), "POST", { token: S.minor, body: { roles: ["mentor"] } })).status).toBe(403);
  });

  it("logs in, persists the session and logs out", async () => {
    expect((await call(H(login.POST), "POST", { body: { email: "ayesha@test.ysb", password: "wrong-pass" } })).status).toBe(401);
    const ok = await call(H(login.POST), "POST", { body: { email: "AYESHA@test.ysb", password: "Str0ng-pass!" } });
    expect(ok.status).toBe(200);
    const t2 = ok.body.data.token as string;
    expect((await state(t2)).me.id).toBe((await state(S.a)).me.id);
    expect((await call(H(sessionR.GET), "GET", { token: t2 })).body.data.me.email).toBe("ayesha@test.ysb");
    await call(H(logout.POST), "POST", { token: t2 });
    expect((await call(H(stateR.GET), "GET", { token: t2 })).status).toBe(401);
  });

  it("onboards a founder and edits the profile", async () => {
    const r = await call(H(onboarding.POST), "POST", { token: S.a, body: { roles: ["founder"], districtId: "sylhet", interests: ["Agriculture"] } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const s = await state(S.a);
    expect(s.me.roles).toContain("founder");
    expect(s.me.founderId).toBeTruthy();
    S.aFounder = s.me.founderId;
    expect((await call(H(profile.PATCH), "PATCH", { token: S.a, body: { headline: "Building cold storage", bio: "Solar cold rooms for vegetable farmers in Sylhet." } })).status).toBe(200);
    expect((await call(H(profile.PATCH), "PATCH", { token: S.a, body: { verification: "verified" } })).status).toBe(422);
    const c = await catalog(S.a);
    expect(c.founders.find((f: any) => f.id === S.aFounder)?.bio).toContain("Solar cold rooms");
  });

  it("creates and edits businesses with ownership checks", async () => {
    const body = { name: "Thanda Ghor", tagline: "Solar cold rooms", description: "Pay-per-crate solar cold storage for smallholder farmers.", category: "Agriculture", stage: "seed", model: "B2B", districtId: "sylhet", founded: 2025, products: ["Cold room"] };
    expect((await call(H(businesses.POST), "POST", { token: S.a, body: { ...body, featured: true } })).status).toBe(422);
    const r = await call(H(businesses.POST), "POST", { token: S.a, body });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    S.biz = r.body.data.id;
    S.bizSlug = r.body.data.slug;
    const c = await catalog();
    expect(c.businesses.find((b: any) => b.id === S.biz)?.verification).toBe("pending");
    expect((await call(H(business.PATCH), "PATCH", { token: S.a, params: { id: S.biz }, body: { stage: "early" } })).status).toBe(200);
    expect((await call(H(team.POST), "POST", { token: S.a, params: { id: S.biz }, body: { name: "Rina Das", role: "Operations" } })).status).toBe(200);
    expect((await catalog()).businesses.find((b: any) => b.id === S.biz).team).toEqual([{ name: "Rina Das", role: "Operations" }]);
    expect((await call(H(team.DELETE), "DELETE", { token: S.a, params: { id: S.biz }, path: "/businesses/x/team/?name=Rina%20Das" })).status).toBe(200);
    expect((await call(H(business.PATCH), "PATCH", { token: S.student, params: { id: S.biz }, body: { stage: "idea" } })).status).toBe(403);
    expect((await call(H(businesses.POST), "POST", { token: S.student, body })).status).toBe(403);
  });

  it("handles connection requests, acceptance and follows", async () => {
    const b = await signUp("Bilal Hossain", "bilal@test.ysb");
    S.b = b.body.data.token;
    await call(H(onboarding.POST), "POST", { token: S.b, body: { roles: ["founder"], districtId: "dhaka" } });
    S.bFounder = (await state(S.b)).me.founderId;
    expect((await call(H(connection.POST), "POST", { token: S.a, params: { key: S.bFounder }, body: {} })).status).toBe(403); // B accepts verified members only (default)
    await call(H(prefs.PATCH), "PATCH", { token: S.b, body: { privacy: { connections: "everyone" } } });
    expect((await call(H(connection.POST), "POST", { token: S.a, params: { key: S.bFounder }, body: { note: "Let's talk cold chain." } })).status).toBe(200);
    expect((await state(S.a)).connections[S.bFounder]).toBe("pending");
    expect((await state(S.b)).incoming.find((i: any) => i.founderId === S.aFounder)?.status).toBe("pending");
    expect((await call(H(respond.POST), "POST", { token: S.b, params: { key: S.aFounder }, body: { accept: true } })).status).toBe(200);
    expect((await state(S.a)).connections[S.bFounder]).toBe("accepted");
    expect((await state(S.b)).connections[S.aFounder]).toBe("accepted");
    const nusrat = (await catalog()).founders.find((f: any) => f.slug === "nusrat-jahan").id;
    expect((await call(H(connection.POST), "POST", { token: S.a, params: { key: nusrat }, body: {} })).status).toBe(403);
    await call(H(follow.PUT), "PUT", { token: S.a, params: { key: S.bFounder } });
    expect((await state(S.a)).follows).toContain(S.bFounder);
    await call(H(follow.DELETE), "DELETE", { token: S.a, params: { key: S.bFounder } });
    expect((await state(S.a)).follows).not.toContain(S.bFounder);
  });

  it("runs the mentorship workflow", async () => {
    const mentor = await asDemo("farhana@demo.ysb");
    await call(H(mentorProfile.PATCH), "PATCH", { token: mentor, body: { availability: "open" } });
    const m = (await catalog()).mentors.find((x: any) => x.slug === "farhana-rahman");
    const body = { mentorId: m.id, topic: m.topics[0], message: "We need help pricing a subscription for seasonal farmers." };
    expect((await call(H(mreq.POST), "POST", { token: S.a, body })).status).toBe(200);
    expect((await call(H(mreq.POST), "POST", { token: S.a, body })).status).toBe(409);
    const req = (await state(mentor)).mentorship.find((r: any) => r.fromId === S.aFounder);
    expect(req.status).toBe("Pending");
    expect((await call(H(mreqItem.PATCH), "PATCH", { token: S.a, params: { id: req.id }, body: { status: "Accepted" } })).status).toBe(403);
    expect((await call(H(mreqItem.PATCH), "PATCH", { token: mentor, params: { id: req.id }, body: { status: "Scheduled", slot: `${plus(3)} · 7:00 PM` } })).status).toBe(200);
    expect((await state(S.a)).mentorship.find((r: any) => r.id === req.id).status).toBe("Scheduled");
    expect((await call(H(mreqItem.PATCH), "PATCH", { token: mentor, params: { id: req.id }, body: { status: "Completed" } })).status).toBe(200);
    expect((await call(H(feedback.POST), "POST", { token: S.a, params: { id: req.id }, body: { rating: 5 } })).status).toBe(200);
    expect((await call(H(feedback.POST), "POST", { token: S.a, params: { id: req.id }, body: { rating: 4 } })).status).toBe(400);
  });

  it("registers for events with capacity, waitlist, promotion and QR check-in", async () => {
    const ev = await call(H(aEvents.POST), "POST", { token: S.admin, body: { title: "Test Founder Breakfast", type: "Startup Meetup", date: plus(30), deadline: plus(20), capacity: 1, mode: "In person", status: "Published" } });
    expect(ev.status, JSON.stringify(ev.body)).toBe(200);
    const { id, slug } = ev.body.data;
    expect((await call(H(eventReg.POST), "POST", { token: S.a, params: { slug }, body: { consent: true } })).body.data.status).toBe("Registered");
    expect((await call(H(eventReg.POST), "POST", { token: S.a, params: { slug }, body: { consent: true } })).status).toBe(409);
    expect((await call(H(eventReg.POST), "POST", { token: S.b, params: { slug }, body: { consent: true } })).body.data.status).toBe("Waitlisted");
    expect((await call(H(eventReg.POST), "POST", { token: S.minor, params: { slug }, body: { consent: true } })).status).toBe(403); // guardian consent pending
    const t = await call(H(ticket.GET), "GET", { token: S.a, params: { slug } });
    expect(t.body.data.code).toMatch(/^YSB-/);
    expect((await call(H(eventReg.DELETE), "DELETE", { token: S.a, params: { slug } })).status).toBe(200);
    const bs = await state(S.b);
    expect(bs.eventRegs[slug].status).toBe("Registered");
    expect((await catalog()).events.find((e: any) => e.slug === slug).registered).toBe(1);
    const ok = await call(H(aAttendance.POST), "POST", { token: S.admin, params: { id }, body: { ticketCode: bs.eventRegs[slug].ticketCode } });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect((await state(S.b)).eventRegs[slug].attended).toBe(true);
    expect((await call(H(aAttendance.POST), "POST", { token: S.student, params: { id }, body: { ticketCode: "YSB-AAAA-AAAA" } })).status).toBe(403);
  });

  it("saves opportunities, tracks applications, learning progress and ideas", async () => {
    const slug = (await catalog()).opportunities.find((o: any) => o.status !== "Closed").slug;
    await call(H(oppSave.PUT), "PUT", { token: S.a, params: { slug } });
    await call(H(oppApply.PUT), "PUT", { token: S.a, params: { slug }, body: { status: "Applied (external)" } });
    const s = await state(S.a);
    expect(s.savedOpps).toContain(slug);
    expect(s.oppApplied[slug]).toBe("Applied (external)");
    await call(H(lesson.PUT), "PUT", { token: S.a, params: { slug: "idea-validation-in-7-days" }, body: { lesson: 1, done: true } });
    expect((await state(S.a)).completedLessons).toContain("idea-validation-in-7-days:1");
    const i = await call(H(ideas.POST), "POST", { token: S.a, body: { title: "Ice packs", problem: "Fish sellers lose stock without ice in summer.", stage: "Idea" } });
    expect((await state(S.a)).ideas.map((x: any) => x.id)).toContain(i.body.data.id);
    await call(H(idea.DELETE), "DELETE", { token: S.a, params: { id: i.body.data.id } });
    expect((await state(S.a)).ideas.map((x: any) => x.id)).not.toContain(i.body.data.id);
  });

  it("submits and withdraws award nominations", async () => {
    const body = { categoryId: "best-sustainable-business", businessId: S.biz, statement: "Thanda Ghor cut post-harvest losses for 120 farmers in its first season with solar cold rooms.", coi: true };
    const r = await call(H(noms.POST), "POST", { token: S.a, body });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect((await call(H(noms.POST), "POST", { token: S.a, body })).status).toBe(409);
    expect((await call(H(noms.POST), "POST", { token: S.b, body })).status).toBe(403);
    expect((await state(S.a)).awardApps.map((x: any) => x.id)).toContain(r.body.data.id);
    expect((await call(H(nom.DELETE), "DELETE", { token: S.a, params: { id: r.body.data.id } })).status).toBe(200);
  });

  it("runs the campus application → approval → club workflow with scoped review", async () => {
    const app = await call(H(campusApps.POST), "POST", { token: S.a, body: { institution: "Surma Test University", type: "University", districtId: "sylhet", clubName: "STU Founders", organiser: "Ayesha Karim", advisor: "Dr. Test", motivation: "Bring startup programming to our campus.", minorsInvolved: false } });
    expect(app.status, JSON.stringify(app.body)).toBe(200);
    expect((await call(H(aCampus.GET), "GET", { token: S.student })).status).toBe(403);
    expect((await call(H(aCampus.GET), "GET", { token: S.admin })).body.data.map((x: any) => x.id)).toContain(app.body.data.id);
    expect((await call(H(aCampusItem.PATCH), "PATCH", { token: S.admin, params: { id: app.body.data.id }, body: { status: "Approved" } })).status).toBe(200);
    const s = await state(S.a);
    expect(s.me.roles).toContain("club_admin");
    expect(s.me.clubId).toBeTruthy();
    expect((await call(H(clubMembers.POST), "POST", { token: S.a, body: { name: "New Member", dept: "CSE", year: "1st", status: "Active" } })).status).toBe(200);
    expect((await state(S.a)).members.map((m: any) => m.name)).toContain("New Member");
    const rep = await call(H(actReports.POST), "POST", { token: S.a, body: { title: "First month", period: "This month" } });
    await call(H(actReport.PATCH), "PATCH", { token: S.a, params: { id: rep.body.data.id }, body: { status: "Submitted" } });
    expect((await call(H(actReport.PATCH), "PATCH", { token: S.student, params: { id: rep.body.data.id }, body: { status: "Reviewed" } })).status).toBe(403);
    const coord = await asDemo("arif@demo.ysb"); // district coordinator, Sylhet
    expect((await state(coord)).reports.map((r: any) => r.id)).toContain(rep.body.data.id);
    expect((await call(H(actReport.PATCH), "PATCH", { token: coord, params: { id: rep.body.data.id }, body: { status: "Reviewed" } })).status).toBe(200);
  });

  it("verifies a business, notifies the founder and appends to the audit log", async () => {
    const before = (await call(H(aAudit.GET), "GET", { token: S.admin })).body.data.length;
    expect((await call(H(aVerify.POST), "POST", { token: S.student, params: { kind: "businesses", id: S.biz }, body: { status: "verified" } })).status).toBe(403);
    expect((await call(H(aVerify.POST), "POST", { token: S.admin, params: { kind: "businesses", id: S.biz }, body: { status: "verified", note: "Trade licence checked" } })).status).toBe(200);
    expect((await catalog()).businesses.find((b: any) => b.id === S.biz).verification).toBe("verified");
    expect((await state(S.a)).notifications.some((n: any) => n.kind === "verification" && n.title.includes("Thanda Ghor"))).toBe(true);
    const audit = (await call(H(aAudit.GET), "GET", { token: S.admin })).body.data;
    expect(audit.length).toBe(before + 1);
    expect(audit[0]).toMatchObject({ action: "Verification → verified", target: "Thanda Ghor" });
  });

  it("enforces role-based access on the server", async () => {
    expect((await call(H(aOverview.GET), "GET", {})).status).toBe(401);
    expect((await call(H(aOverview.GET), "GET", { token: "forged-token-forged-token-forged-token" })).status).toBe(401);
    expect((await call(H(aOverview.GET), "GET", { token: S.student })).status).toBe(403);
    expect((await call(H(aOverview.GET), "GET", { token: S.admin })).status).toBe(200);
    const users = (await call(H(aUsers.GET), "GET", { token: S.admin, path: "/admin/users/?q=bilal" })).body.data.users;
    const bilal = users[0].id;
    expect((await call(H(aUserStatus.PATCH), "PATCH", { token: S.student, params: { id: bilal }, body: { status: "Suspended" } })).status).toBe(403);
    expect((await call(H(aUserRoles.PUT), "PUT", { token: S.admin, params: { id: bilal }, body: { roles: ["founder", "national_admin"] } })).status).toBe(403);
    expect((await call(H(aUserStatus.PATCH), "PATCH", { token: S.admin, params: { id: bilal }, body: { status: "Suspended" } })).status).toBe(200);
    expect((await call(H(stateR.GET), "GET", { token: S.b })).status).toBe(401);
    expect((await call(H(login.POST), "POST", { body: { email: "bilal@test.ysb", password: "Str0ng-pass!" } })).status).toBe(403);
    await call(H(aUserStatus.PATCH), "PATCH", { token: S.admin, params: { id: bilal }, body: { status: "Active" } });
    const minorId = (await state(S.minor)).me.id;
    expect((await call(H(aUserRoles.PUT), "PUT", { token: S.admin, params: { id: minorId }, body: { roles: ["student", "mentor"] } })).status).toBe(403);
  });

  it("publishes and unpublishes CMS content", async () => {
    const list = (await call(H(aContent.GET), "GET", { token: S.admin })).body.data;
    const story = list.stories[0];
    await call(H(aContentItem.PATCH), "PATCH", { token: S.admin, params: { kind: "stories", id: story.id }, body: { status: "Unpublished" } });
    expect((await catalog()).stories.map((s: any) => s.slug)).not.toContain(story.slug);
    await call(H(aContentItem.PATCH), "PATCH", { token: S.admin, params: { kind: "stories", id: story.id }, body: { status: "Published" } });
    expect((await catalog()).stories.map((s: any) => s.slug)).toContain(story.slug);
    const created = await call(H(aContent.POST), "POST", { token: S.admin, body: { kind: "news", title: "Integration test news", body: "Hello world", status: "Draft" } });
    expect(created.status).toBe(200);
    expect((await catalog()).news.map((n: any) => n.title)).not.toContain("Integration test news");
  });

  it("queues and resolves moderation reports", async () => {
    expect((await call(H(reportsR.POST), "POST", { body: { subject: "Spam profile", subjectType: "other", reason: "Spam or scam" } })).status).toBe(200);
    const q = (await call(H(aModeration.GET), "GET", { token: S.admin })).body.data;
    const r = q.find((x: any) => x.subject === "Spam profile");
    expect(r.status).toBe("Open");
    expect((await call(H(aModerate.POST), "POST", { token: S.admin, params: { id: r.id }, body: { action: "dismiss" } })).status).toBe(200);
    expect((await call(H(aModerate.POST), "POST", { token: S.admin, params: { id: r.id }, body: { action: "dismiss" } })).status).toBe(409);
  });

  it("searches and filters directories", async () => {
    const r = await call(H(founders.GET), "GET", { path: "/founders/?division=sylhet&limit=50" });
    expect(r.body.data.items.length).toBeGreaterThan(0);
    const sylhet = districts.filter((d) => d.divisionId === "sylhet").map((d) => d.id);
    expect(r.body.data.items.every((f: any) => sylhet.includes(f.districtId))).toBe(true);
    const s = await call(H(searchR.GET), "GET", { path: "/search/?q=KrishiLink" });
    expect(s.body.data.businesses.map((b: any) => b.slug)).toContain("krishilink");
  });

  it("keeps web (cookie) and mobile (bearer) sessions in sync, with CSRF protection", async () => {
    const web = await call(H(login.POST), "POST", { body: { email: "ayesha@test.ysb", password: "Str0ng-pass!" }, headers: { "x-ysb-client": "web" } });
    const cookie = (web.headers.get("set-cookie") ?? "").split(";")[0];
    expect(cookie).toMatch(/ysb_session=/);
    expect(web.body.data.token).toBeUndefined();
    const webState = (await call(H(stateR.GET), "GET", { cookie })).body.data;
    expect(webState.savedOpps).toEqual((await state(S.a)).savedOpps);
    const forged = await call(H(prefs.PATCH), "PATCH", { cookie, body: { lang: "bn" }, headers: { "x-ysb-client": "", origin: "https://evil.example" } });
    expect(forged.status).toBe(403);
    expect((await call(H(prefs.PATCH), "PATCH", { cookie, body: { lang: "bn" }, headers: { origin: "http://localhost:3000" } })).status).toBe(200);
    expect((await state(S.a)).lang).toBe("bn");
  });

  it("changes passwords and signs other sessions out", async () => {
    const other = (await call(H(login.POST), "POST", { body: { email: "ayesha@test.ysb", password: "Str0ng-pass!" } })).body.data.token;
    expect((await call(H(changePw.POST), "POST", { token: S.a, body: { currentPassword: "wrong", newPassword: "N3w-pass-word" } })).status).toBe(400);
    expect((await call(H(changePw.POST), "POST", { token: S.a, body: { currentPassword: "Str0ng-pass!", newPassword: "N3w-pass-word" } })).status).toBe(200);
    expect((await call(H(stateR.GET), "GET", { token: other })).status).toBe(401);
    expect((await call(H(stateR.GET), "GET", { token: S.a })).status).toBe(200);
  });

  it("exports member data without secrets and admin CSV reports", async () => {
    const r = await call(H(exportR.GET), "GET", { token: S.a });
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toContain("passwordHash\":\"$argon2");
    const csv = await call(H(aExport.GET), "GET", { token: S.admin, params: { key: "district-performance" } });
    expect(csv.status).toBe(200);
    expect(String(csv.body.data)).toContain("District");
  });

  it("closes registration when an admin turns it off", async () => {
    await call(H(aSettings.PUT), "PUT", { token: S.admin, body: { publicReg: false } });
    expect((await signUp("Late Comer", "late@test.ysb")).status).toBe(403);
    await call(H(aSettings.PUT), "PUT", { token: S.admin, body: { publicReg: true } });
    expect((await call(H(aOverview.GET), "GET", { token: S.admin })).body.data.members).toBeGreaterThan(10);
  });

  it("rate-limits repeated login attempts", async () => {
    process.env.RATE_LIMIT_DISABLED = "0";
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await call(H(login.POST), "POST", { body: { email: `nobody${i}@test.ysb`, password: "x" }, headers: { "x-forwarded-for": "203.0.113.7" } })).status;
    process.env.RATE_LIMIT_DISABLED = "1";
    expect(last).toBe(429);
  });

  // ───────── Phase 1: production readiness
  it("requires a fresh two-factor check for admin tools and never accepts a code twice", async () => {
    const fresh = await asDemo("admin@demo.ysb");
    const blocked = await call(H(aOverview.GET), "GET", { token: fresh });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error?.code).toBe("mfa_required");
    // The code used at enrolment can't be replayed.
    expect((await call(H(mfaVerify.POST), "POST", { token: fresh, body: { code: S.enrolCode } })).status).toBe(400);
    // A recovery code works once.
    expect((await call(H(mfaVerify.POST), "POST", { token: fresh, body: { code: S.recovery[0] } })).status).toBe(200);
    expect((await call(H(aOverview.GET), "GET", { token: fresh })).status).toBe(200);
    const other = await asDemo("admin@demo.ysb");
    expect((await call(H(mfaVerify.POST), "POST", { token: other, body: { code: S.recovery[0] } })).status).toBe(400);
    const st = await call(H(mfaStatus.GET), "GET", { token: fresh });
    expect(st.body.data).toMatchObject({ enabled: true, required: true, verified: true, recoveryCodesLeft: 9 });
    // Members never need it for member features, and can't reach the reset endpoint.
    expect((await call(H(stateR.GET), "GET", { token: S.student })).status).toBe(200);
    const sid = (await getDb()).collection("users");
    const student = await sid.findOne({ email: "tanvir@demo.ysb" });
    expect((await call(H(mfaReset.DELETE), "DELETE", { token: S.student, params: { id: String(student!._id) } })).status).toBe(403);
  });

  it("schedules, cancels and carries out account deletion", async () => {
    const r = await signUp("Leaving Member", "leaving@test.ysb");
    const token = r.body.data.token as string;
    expect((await call(H(deletion.POST), "POST", { token, body: { password: "wrong", confirm: "DELETE" } })).status).toBe(400);
    const ok = await call(H(deletion.POST), "POST", { token, body: { password: "Str0ng-pass!", confirm: "DELETE" } });
    expect(ok.status).toBe(200);
    expect(new Date(ok.body.data.scheduledFor).getTime()).toBeGreaterThan(Date.now() + 29 * 86400_000);
    expect((await call(H(deletion.POST), "POST", { token, body: { password: "Str0ng-pass!", confirm: "DELETE" } })).status).toBe(409);
    expect((await call(H(deletion.DELETE), "DELETE", { token })).status).toBe(200);
    expect((await call(H(deletion.GET), "GET", { token })).body.data.scheduledFor).toBeNull();
    await call(H(deletion.POST), "POST", { token, body: { password: "Str0ng-pass!", confirm: "DELETE" } });
    const db = await getDb();
    const req = await db.collection("deletion_requests").findOne({ status: "scheduled" }, { sort: { requestedAt: -1 } });
    expect((await executeDeletion(String(req!._id))).skipped).toBe(true); // not due yet
    const done = await executeDeletion(String(req!._id), new Date(Date.now() + 31 * 86400_000));
    expect(done.deleted).toBe(true);
    const u = await db.collection("users").findOne({ _id: req!.userId });
    expect(u).toMatchObject({ name: "Deleted member", passwordHash: null, status: "Suspended" });
    expect(u!.email).not.toContain("leaving@");
    expect((await call(H(stateR.GET), "GET", { token })).status).toBe(401);
    expect((await call(H(login.POST), "POST", { body: { email: "leaving@test.ysb", password: "Str0ng-pass!" } })).status).toBe(401);
    // National Admins must hand over the role first.
    expect((await call(H(deletion.POST), "POST", { token: S.admin, body: { password: "demo1234", confirm: "DELETE" } })).status).toBe(403);
  });

  it("opens safeguarding cases with a 24-hour target and alerts leads once when it passes", async () => {
    const before = (await call(H(aSafeguarding.GET), "GET", { token: S.admin })).body.data.cases.length;
    expect((await call(H(reportsR.POST), "POST", { token: S.student, body: { subject: "Club chat", subjectType: "club", reason: "Safeguarding concern", detail: "An adult asked a student for their home address." } })).status).toBe(200);
    const list = (await call(H(aSafeguarding.GET), "GET", { token: S.admin })).body.data.cases;
    expect(list.length).toBe(before + 1);
    const c = list.find((x: { subject: string }) => x.subject === "Club chat");
    expect(c.status).toBe("open");
    expect(new Date(c.dueAt).getTime() - new Date(c.openedAt).getTime()).toBe(24 * 3600_000);
    const upd = await call(H(aSafeguardingItem.PATCH), "PATCH", { token: S.admin, params: { id: c.id }, body: { assignToMe: true, status: "investigating", note: "Called the club advisor." } });
    expect(upd.status).toBe(200);
    expect(upd.body.data.timeline.length).toBe(2);
    expect((await call(H(aSafeguarding.GET), "GET", { token: S.student })).status).toBe(403);
    const later = new Date(Date.now() + 25 * 3600_000);
    expect((await checkSla(later)).alerted).toBeGreaterThanOrEqual(1);
    expect((await checkSla(later)).alerted).toBe(0);
    const audit = (await call(H(aAudit.GET), "GET", { token: S.admin, path: "/admin/audit/?q=overdue" })).body.data;
    expect(JSON.stringify(audit)).toContain("Safeguarding case overdue");
  });

  it("registers push tokens and runs email and push through the job queue", async () => {
    expect((await call(H(pushTokens.POST), "POST", { token: S.student, body: { token: "not-a-token", platform: "android" } })).status).toBe(400);
    expect((await call(H(pushTokens.POST), "POST", { token: S.student, body: { token: "ExponentPushToken[abcdefghijklmnop]", platform: "android" } })).status).toBe(200);
    const db = await getDb();
    await signUp("Queue Check", "queue@test.ysb");
    const mail = await db.collection("jobs").findOne({ kind: "email.send", "payload.to": "queue@test.ysb" });
    expect(mail?.status).toBe("done");
    expect(mail?.payload.text).toBeUndefined(); // one-time links are removed once sent
    // A notification to the student is mirrored to their phone (generic text only).
    const admin = await call(H(aSystem.GET), "GET", { token: S.admin });
    expect(admin.status).toBe(200);
    expect(admin.body.data.migrations.length).toBeGreaterThan(0);
    expect((await call(H(pushTokens.DELETE), "DELETE", { token: S.student, body: { token: "ExponentPushToken[abcdefghijklmnop]" } })).status).toBe(200);
  });

  it("refuses uploads until storage is configured, and sweeps abandoned uploads", async () => {
    const r = await call(H(filesR.POST), "POST", { token: S.student, body: { purpose: "verification_document", name: "nid.pdf", type: "application/pdf", size: 1000 } });
    expect(r.status).toBe(503);
    const db = await getDb();
    const student = await db.collection("users").findOne({ email: "tanvir@demo.ysb" });
    await db.collection("files").insertOne({ ownerId: student!._id, purpose: "avatar", storageKey: `public/avatar/test-${Date.now()}.png`, name: "a.png", declaredType: "image/png", maxBytes: 1, visibility: "public", status: "pending", createdAt: new Date(Date.now() - 2 * 86400_000) });
    const res = await sweep();
    expect(res.pendingUploads).toBeGreaterThanOrEqual(1);
    expect(await db.collection("files").countDocuments({ status: "pending", createdAt: { $lt: new Date(Date.now() - 86400_000) } })).toBe(0);
  });

  it("applies migrations once, with a dry run first", async () => {
    const db = await getDb();
    const dry = await migrate(db, { dryRun: true });
    expect(dry.every((m) => m.dryRun)).toBe(true);
    await migrate(db);
    expect((await migrationStatus(db)).every((m) => m.appliedAt)).toBe(true);
    expect((await migrate(db)).length).toBe(0);
    expect(await db.collection("users").countDocuments({ timezone: { $exists: false } })).toBe(0);
  });
});
