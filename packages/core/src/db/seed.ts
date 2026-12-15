/**
 * Development seed: loads the fictional demo records from packages/shared into MongoDB.
 * Every seeded document carries `isDemo: true` and its original prototype id in `legacyId`,
 * so it can never be confused with real member data and can be removed in one step.
 * Refuses to run when NODE_ENV=production unless explicitly forced.
 */
import { ObjectId, type Db } from "mongodb";
import {
  awardCategories, awardEdition, businesses, clubs, events, founders, hallOfFame, institutions, jury, learning, mentors, news, nominations,
  opportunities, personas, seedNotifications, stories, type Role,
} from "@ysb/shared";
import { collectionsOf, C } from "./collections";
import { ensureSchema } from "./schema";
import type * as T from "./types";
import { hashPassword, ticketCode } from "../auth/crypto";

const D = { isDemo: true } as const;
const omitId = <X extends { id: string }>(x: X): Omit<X, "id"> => {
  const { id: _drop, ...rest } = x;
  void _drop;
  return rest;
};
const at = (iso: string) => new Date(iso.length === 10 ? iso + "T09:00:00+06:00" : iso + "+06:00");

export async function dropDemoData(db: Db) {
  const c = collectionsOf(db);
  for (const coll of Object.values(c)) await coll.deleteMany({ isDemo: true } as never);
}

export async function resetDatabase(db: Db) {
  for (const name of Object.values(C)) await db.collection(name).deleteMany({});
}

export async function seed(db: Db, opts: { password: string; log?: (m: string) => void }) {
  const log = opts.log ?? (() => {});
  await ensureSchema(db, log);
  const c = collectionsOf(db);
  if (await c.users.countDocuments({})) throw new Error("Database already has users. Run with --reset to wipe it first (never in production).");

  const now = new Date();
  const ids = new Map<string, ObjectId>(); // legacy id → ObjectId
  const id = (legacy: string) => {
    if (!ids.has(legacy)) ids.set(legacy, new ObjectId());
    return ids.get(legacy)!;
  };
  const pwHash = await hashPassword(opts.password);
  const base = <X extends object>(x: X, legacy: string, created = now) => ({ ...x, ...D, legacyId: legacy, createdAt: created, updatedAt: created });

  // ── Users. Personas can log in; other directory profiles are login-less demo accounts.
  const personaFor = (pred: (p: (typeof personas)[number]) => boolean) => personas.find(pred);
  const users: T.UserDoc[] = [];
  const mkUser = (u: Partial<T.UserDoc> & { _id: ObjectId; email: string; name: string; roles: Role[]; districtId: string; createdAt: Date }, login: boolean): T.UserDoc => ({
    passwordHash: login ? pwHash : null,
    dateOfBirth: new Date("1996-01-01T00:00:00Z"),
    isMinor: false,
    emailVerifiedAt: u.createdAt,
    status: "Active",
    scopes: [],
    onboarded: true,
    headline: "",
    locale: "en",
    privacy: { profile: "public", contact: false, education: true, businesses: true, connections: "everyone" },
    notifPrefs: { connection: true, event: true, mentorship: true, award: true, opportunity: true, announcement: true, email: false },
    recentSearches: [],
    updatedAt: u.createdAt,
    ...D,
    ...u,
  });

  for (const p of personas) {
    const uid = id(p.id);
    const club = p.clubId ? id(p.clubId) : null;
    const scopes: T.RoleScope[] = [];
    if (p.roles.includes("district_coord")) scopes.push({ role: "district_coord", scopeType: "district", scopeId: p.districtId });
    if (p.roles.includes("division_coord")) scopes.push({ role: "division_coord", scopeType: "division", scopeId: p.districtId === "rajshahi" ? "rajshahi" : p.districtId });
    for (const r of ["club_admin", "faculty", "ambassador"] as const) if (p.roles.includes(r) && club) scopes.push({ role: r, scopeType: "club", scopeId: club.toHexString() });
    users.push(
      mkUser(
        {
          _id: uid, email: p.email, name: p.name, roles: p.roles, districtId: p.districtId, headline: p.headline, institution: p.institution, clubId: club, scopes,
          founderProfileId: p.founderId ? id(p.founderId) : null, mentorProfileId: p.mentorId ? id(p.mentorId) : null, legacyId: p.id, createdAt: at("2025-09-01"),
          ...(p.founderId ? { privacy: { profile: "public" as const, contact: false, education: true, businesses: true, connections: "verified" as const } } : {}),
          recentSearches: p.id === "p-founder" ? ["agritech", "Sylhet"] : [],
        },
        true,
      ),
    );
  }
  for (const f of founders) {
    if (personaFor((p) => p.founderId === f.id)) continue;
    users.push(mkUser({ _id: id("u-" + f.id), email: `${f.slug}@member.example`, name: f.name, roles: ["founder"], districtId: f.districtId, headline: f.headline, institution: f.institution, founderProfileId: id(f.id), legacyId: "u-" + f.id, createdAt: at(f.joined) }, false));
  }
  for (const m of mentors) {
    if (personaFor((p) => p.mentorId === m.id)) continue;
    users.push(mkUser({ _id: id("u-" + m.id), email: `${m.slug}@member.example`, name: m.name, roles: ["mentor"], districtId: m.districtId, headline: m.title, mentorProfileId: id(m.id), legacyId: "u-" + m.id, createdAt: at("2025-06-01") }, false));
  }
  const maliha = mkUser({ _id: id("u-maliha"), email: "maliha.rahman@member.example", name: "Maliha Rahman", roles: ["student"], districtId: "dhaka", headline: "Pharmacy student, MUST", clubId: id("c1"), legacyId: "u-maliha", createdAt: at("2025-10-01") }, false);
  users.push(maliha);
  await c.users.insertMany(users.map((u) => Object.fromEntries(Object.entries(u).filter(([, v]) => v !== undefined)) as T.UserDoc));

  // ── Admin Panel staff (demo): one account per CMS role, all with the seed password. They sign in at the
  // Admin Panel (admin.<domain>), not on the website's demo buttons.
  const staff: [string, string, Role][] = [
    ["webadmin@demo.ysb", "Website Administrator (demo)", "website_admin"],
    ["content@demo.ysb", "Content Manager (demo)", "content_manager"],
    ["editor@demo.ysb", "Editor (demo)", "editor"],
    ["reviewer@demo.ysb", "Reviewer (demo)", "reviewer"],
    ["media@demo.ysb", "Media Manager (demo)", "media_manager"],
  ];
  await c.users.insertMany(
    staff.map(([email, name, r]) => {
      const u = mkUser({ _id: new ObjectId(), email, name, roles: [r], districtId: "dhaka", createdAt: now }, true);
      return Object.fromEntries(Object.entries({ ...u, activeRole: r }).filter(([, v]) => v !== undefined)) as T.UserDoc;
    }),
  );
  log(`  staff accounts: ${staff.map(([e]) => e).join(", ")}`);

  // ── Website content (CMS): starting pages, menus, programmes, policies and settings. Not demo data.
  const { ensureCmsDefaults } = await import("../cms/defaults");
  log(`  CMS content: ${await ensureCmsDefaults(db)} documents`);
  log(`users: ${users.length}`);
  const userOfFounder = (fid: string) => users.find((u) => u.founderProfileId?.equals(id(fid)))!._id;
  const userOfMentor = (mid: string) => users.find((u) => u.mentorProfileId?.equals(id(mid)))!._id;

  // ── Founders, businesses, mentors
  await c.founders.insertMany(
    founders.map((f) => {
      const { id: legacy, businessIds, ...rest } = f;
      void businessIds;
      return { _id: id(legacy), userId: userOfFounder(legacy), ...rest, openToCofounder: f.openToCofounder ?? false, ...base({}, legacy, at(f.joined)) };
    }),
  );
  await c.businesses.insertMany(
    businesses.map((b) => {
      const { id: legacy, founderIds, ownerId, createdAt, ...rest } = b;
      void ownerId;
      return { ...rest, _id: id(legacy), founderIds: founderIds.map(id), ownerUserId: userOfFounder(founderIds[0]), website: b.website, ...base({}, legacy, at(createdAt)) };
    }),
  );
  // Completed seeded sessions are counted live, so subtract them from the pre-platform base.
  const seededCompleted: Record<string, number> = { m1: 1 };
  await c.mentors.insertMany(
    mentors.map((m) => {
      const { id: legacy, sessions, verified, ...rest } = m;
      return { ...rest, _id: id(legacy), userId: userOfMentor(legacy), sessionsBase: sessions - (seededCompleted[legacy] ?? 0), verification: verified ? "verified" : "pending", ...base({}, legacy, at("2025-06-01")) } as T.MentorProfileDoc;
    }),
  );
  log("founders, businesses, mentors");

  // ── Campus
  await c.institutions.insertMany(institutions.map((i) => ({ ...omitId(i), _id: id(i.id), verification: i.clubStatus === "none" ? "not_submitted" : i.clubStatus === "pending" ? "pending" : "verified", ...base({}, i.id, at("2025-03-01")) }) as unknown as T.InstitutionDoc));
  const c1Members: { legacy: string; name: string; dept: string; year: string; status: T.ClubMemberDoc["status"]; role?: string; user?: string }[] = [
    { legacy: "cm1", name: "Sadia Afrin", dept: "BBA", year: "4th", status: "Active", role: "President", user: "p-club" },
    { legacy: "cm2", name: "Tanvir Hasan", dept: "CSE", year: "3rd", status: "Active", role: "Vice President", user: "p-student" },
    { legacy: "cm3", name: "Rifat Karim", dept: "EEE", year: "3rd", status: "Active", role: "General Secretary" },
    { legacy: "cm4", name: "Maliha Rahman", dept: "Pharmacy", year: "2nd", status: "Active", role: "Treasurer", user: "u-maliha" },
    { legacy: "cm5", name: "Shahriar Alam", dept: "CSE", year: "2nd", status: "Active" },
    { legacy: "cm6", name: "Nowshin Tabassum", dept: "Architecture", year: "1st", status: "Pending" },
    { legacy: "cm7", name: "Arafat Hossain", dept: "BBA", year: "1st", status: "Pending" },
    { legacy: "cm8", name: "Fahmida Yasmin", dept: "English", year: "4th", status: "Active" },
    { legacy: "cm9", name: "Ridwan Chowdhury", dept: "Civil", year: "Graduated", status: "Alumni" },
  ];
  const activeSeeded = c1Members.filter((m) => m.status === "Active").length;
  await c.clubs.insertMany(
    clubs.map((cl) => {
      const { id: legacy, institutionId, members, ...rest } = cl;
      return { ...rest, _id: id(legacy), institutionId: id(institutionId), membersBase: members - (legacy === "c1" ? activeSeeded : 0), status: "Active" as const, ...base({}, legacy, at(`${cl.founded}-02-01`)) };
    }),
  );
  await c.clubMembers.insertMany(c1Members.map((m) => ({ _id: id(m.legacy), clubId: id("c1"), userId: m.user ? id(m.user) : null, name: m.name, dept: m.dept, year: m.year, status: m.status, role: m.role, ...base({}, m.legacy, at("2025-10-01")) })));
  await c.marketStalls.insertMany(
    [
      ["mk1", "Tote Theory", "Fahmida Yasmin", "Hand-printed tote bags", "Approved", 14200],
      ["mk2", "CodeBuddy", "Shahriar Alam", "Python tutoring sessions", "Approved", 9000],
      ["mk3", "Pitha Ghar", "Maliha Rahman", "Winter pitha boxes", "Approved", 18650],
      ["mk4", "Clay & Co", "Nowshin Tabassum", "Terracotta planters", "Applied", undefined],
      ["mk5", "ByteFix", "Arafat Hossain", "Phone repair stall", "Applied", undefined],
    ].map(([legacy, venture, owner, product, status, sales]) => ({ _id: id(legacy as string), clubId: id("c1"), period: "2026-12", venture: venture as string, owner: owner as string, product: product as string, status: status as T.MarketStallDoc["status"], sales: sales as number | undefined, ...base({}, legacy as string, at("2026-11-20")) })),
  );
  await c.activityReports.insertMany([
    { _id: id("r1"), clubId: id("c1"), districtId: "dhaka", createdBy: id("p-club"), title: "October activity report", period: "Oct 2026", status: "Reviewed" as const, created: "2026-11-03", ...base({}, "r1", at("2026-11-03")) },
    { _id: id("r2"), clubId: id("c1"), districtId: "dhaka", createdBy: id("p-club"), title: "November activity report", period: "Nov 2026", status: "Draft" as const, created: "2026-11-24", ...base({}, "r2", at("2026-11-24")) },
    { _id: id("rx1"), clubId: id("c5"), districtId: "sylhet", createdBy: null, title: "Surma Valley Entrepreneurs Club — November", period: "Nov 2026", status: "Submitted" as const, created: "2026-11-23", ...base({}, "rx1", at("2026-11-23")) },
    { _id: id("rx2"), clubId: id("c3"), districtId: "rajshahi", createdBy: null, title: "Barind Agripreneurs Forum — November", period: "Nov 2026", status: "Submitted" as const, created: "2026-11-22", ...base({}, "rx2", at("2026-11-22")) },
  ]);
  await c.campusApplications.insertMany([
    { _id: id("ca1"), institution: "Shapla Model School & College", type: "School", districtId: "gazipur", clubName: "Shapla Young Entrepreneurs", organiser: "Class XI student council (guardian consent on file)", advisor: "Mrs. Nasima Akter", motivation: "Introduce entrepreneurship through a school market day.", status: "Under review" as const, created: "2026-11-02", minorsInvolved: true, safeguardingLead: "Mrs. Nasima Akter", institutionalApproval: true, ...base({}, "ca1", at("2026-11-02")) },
    { _id: id("ca2"), institution: "Jamuna Business School", type: "University", districtId: "tangail", clubName: "JBS Startup Society", organiser: "Shakil Ahmed", advisor: "Dr. Moinul Haque", motivation: "Bring startup programming to Tangail.", status: "Submitted" as const, created: "2026-11-19", minorsInvolved: false, ...base({}, "ca2", at("2026-11-19")) },
  ]);
  log("campus");

  // ── Events & registrations
  const nusrat = id("p-founder");
  const seededRegs: { slug: string; status: "Registered"; attended?: boolean; at: string }[] = [
    { slug: "webinar-pricing-unit-economics", status: "Registered", at: "2026-11-20T10:00:00" },
    { slug: "mymensingh-startup-expo-2026", status: "Registered", attended: true, at: "2026-10-01T10:00:00" },
  ];
  await c.events.insertMany(
    events.map((e) => {
      const { id: legacy, registered, ...rest } = e;
      const live = seededRegs.filter((r) => r.slug === e.slug).length;
      return { ...rest, _id: id(legacy), registeredBase: registered - live, liveRegistered: live, status: "Published" as const, ...base({}, legacy, at("2026-08-01")) };
    }),
  );
  await c.eventRegistrations.insertMany(
    seededRegs.map((r) => ({ _id: new ObjectId(), eventId: id(events.find((e) => e.slug === r.slug)!.id), userId: nusrat, status: r.status, guardianConsent: false, ticketCode: ticketCode(), attendedAt: r.attended ? at("2026-10-18") : null, ...D, createdAt: at(r.at), updatedAt: at(r.at) })),
  );

  // ── Opportunities, learning, content
  await c.opportunities.insertMany(opportunities.map((o) => ({ ...omitId(o), _id: id(o.id), publish: "Published", ...base({}, o.id, at("2026-09-01")) }) as unknown as T.OpportunityDoc));
  await c.opportunityTracks.insertMany([
    { _id: new ObjectId(), userId: nusrat, opportunityId: id(opportunities.find((o) => o.slug === "green-delta-climate-grant")!.id), saved: true, appStatus: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: nusrat, opportunityId: id(opportunities.find((o) => o.slug === "padma-accelerator-cohort-5")!.id), saved: false, appStatus: "Application started", createdAt: now, updatedAt: now },
  ]);
  await c.learning.insertMany(learning.map((l) => ({ ...omitId(l), _id: id(l.id), publish: "Published", ...base({}, l.id, at("2026-09-01")) }) as unknown as T.LearningDoc));
  await c.courseProgress.insertMany(
    [nusrat, id("p-student")].map((u) => ({ _id: new ObjectId(), userId: u, resourceSlug: "idea-validation-in-7-days", completed: [1, 2], completedAt: null, createdAt: now, updatedAt: now })),
  );
  await c.stories.insertMany([
    ...stories.map((s) => ({ ...omitId(s), _id: id(s.id), founderId: s.founderId ? id(s.founderId) : null, businessId: s.businessId ? id(s.businessId) : null, publish: "Published", ...base({}, s.id, at(s.date)) }) as unknown as T.StoryDoc),
    { _id: id("cs1"), slug: "how-we-sold-500-pitha-boxes", title: "How we sold 500 pitha boxes in one weekend", category: "Campus innovation", author: "Maliha Rahman", date: "2026-11-22", excerpt: "A student venture's first big weekend at the campus market.", body: ["Community submission awaiting moderation."], minutes: 4, publish: "Draft" as const, submittedBy: maliha._id, ...base({}, "cs1", at("2026-11-22")) },
  ]);
  await c.news.insertMany(news.map((n) => ({ ...omitId(n), _id: id(n.id), publish: "Published", ...base({}, n.id, at(n.date)) }) as unknown as T.NewsDoc));
  await c.pages.insertMany(
    ["Homepage hero", "About — Mission & Vision", "Governance", "Footer", "Privacy Policy", "Child Safeguarding Policy"].map((t, i) => ({ _id: new ObjectId(), key: t.toLowerCase().replace(/[^a-z]+/g, "-"), title: t, slug: t.toLowerCase().replace(/[^a-z]+/g, "-"), publish: "Published" as const, ...base({}, "pg" + i, at("2026-11-01")) })),
  );
  log("events, opportunities, learning, content");

  // ── Awards
  await c.awardEditions.insertOne({ _id: new ObjectId(), ...awardEdition, resultsLocked: true, ...base({}, "edition-2027", at("2026-11-15")) });
  await c.awardCategories.insertMany(awardCategories.map((a, i) => ({ _id: new ObjectId(), key: a.id, editionYear: awardEdition.year, name: a.name, description: a.description, criteria: a.criteria, order: i, ...base({}, a.id, at("2026-11-15")) })));
  await c.nominations.insertMany(
    nominations.map((n) => ({ _id: id(n.id), categoryKey: n.categoryId, businessId: id(n.businessId), founderId: id(n.founderId), nominatorUserId: userOfFounder(n.founderId), statement: "", coi: true, status: n.status, submitted: n.submitted, ...base({}, n.id, at(n.submitted)) })),
  );
  const live: Record<string, { a: number; d: number }> = {};
  const assignments: T.JuryAssignmentDoc[] = [];
  for (const n of nominations)
    for (const j of n.jury ?? []) {
      const scored = n.id === "nm3" && j === "j3" ? n.scores : undefined;
      live[j] = { a: (live[j]?.a ?? 0) + 1, d: (live[j]?.d ?? 0) + (scored ? 1 : 0) };
      assignments.push({ _id: new ObjectId(), juryId: id(j), nominationId: id(n.id), coiConfirmed: !!scored, recused: false, scores: scored ?? null, submittedAt: scored ? at("2026-11-23") : null, ...base({}, `${n.id}-${j}`, at(n.submitted)) });
    }
  await c.juryMembers.insertMany(jury.map((j) => ({ _id: id(j.id), name: j.name, expertise: j.expertise, coi: j.coi, userId: null, assignedBase: j.assigned - (live[j.id]?.a ?? 0), completedBase: j.completed - (live[j.id]?.d ?? 0), ...base({}, j.id, at("2026-11-15")) })));
  await c.juryAssignments.insertMany(assignments);
  await c.hallOfFame.insertMany(hallOfFame.map((h, i) => ({ _id: new ObjectId(), year: h.year, category: h.category, founderId: id(h.founderId), businessId: id(h.businessId), ...base({}, "hof" + i, at("2025-03-28")) })));
  log("awards");

  // ── Network, mentorship, notifications for the demo personas
  const conn = (from: ObjectId, to: ObjectId, status: T.ConnectionDoc["status"], note?: string) => ({ _id: new ObjectId(), requesterId: from, addresseeId: to, status, note, ...D, createdAt: at("2026-11-10"), updatedAt: at("2026-11-10") });
  await c.connections.insertMany([
    conn(nusrat, userOfFounder("f6"), "accepted"),
    conn(nusrat, userOfFounder("f5"), "accepted"),
    conn(nusrat, userOfFounder("f11"), "accepted"),
    conn(nusrat, userOfFounder("f9"), "pending"),
    conn(userOfFounder("f13"), nusrat, "pending", "Hi Nusrat — we're exploring campus pickup for fresh produce. Would love your advice."),
    conn(userOfFounder("f8"), nusrat, "pending", "Fellow agritech founder from Rangpur. Keen to learn about your collection points."),
  ]);
  await c.follows.insertMany(["f17", "f4"].map((f) => ({ _id: new ObjectId(), followerId: nusrat, followeeId: userOfFounder(f), createdAt: now, isDemo: true })));
  const mr = (legacy: string, mentor: string, mentee: string, fromName: string, topic: string, message: string, status: T.MentorshipRequestDoc["status"], created: string, slot?: string) => ({
    _id: id(legacy), mentorId: id(mentor), menteeUserId: mentee === "p-founder" ? nusrat : userOfFounder(mentee), fromName, fromFounderId: id(mentee === "p-founder" ? "f1" : mentee), topic, message, status, created, slot, ...base({}, legacy, at(created)),
  });
  await c.mentorship.insertMany([
    mr("mr1", "m3", "p-founder", "Nusrat Jahan", "Buyer contracts", "Looking for advice on structuring forward contracts with retail buyers.", "Scheduled", "2026-11-10", "2026-11-28 · 6:00 PM"),
    mr("mr2", "m1", "f13", "Tasnim Ferdous", "First 100 customers", "CampusKart has 300 sign-ups but few repeat buyers. How should we think about retention?", "Pending", "2026-11-22"),
    mr("mr3", "m1", "f8", "Mehedi Hasan Rony", "Pricing", "How do I price a subscription for dairy farmers with seasonal income?", "Pending", "2026-11-23"),
    mr("mr4", "m1", "f9", "Fariha Tabassum", "Sales hiring", "Hiring our first two field sales reps.", "Scheduled", "2026-11-12", "2026-11-27 · 8:00 PM"),
    mr("mr5", "m1", "f12", "Rakibul Alam", "Pricing", "Corporate lunch pricing review.", "Completed", "2026-10-20", "2026-10-29 · 7:00 PM"),
  ]);
  await c.ideas.insertOne({ _id: new ObjectId(), userId: id("p-student"), title: "Hostel laundry pickup", problem: "Students in private hostels lose hours every week to laundry.", stage: "Validating", created: "2026-11-02", createdAt: at("2026-11-02"), updatedAt: at("2026-11-02") });
  await c.notifications.insertMany(seedNotifications.map((n) => ({ _id: new ObjectId(), userId: nusrat, kind: n.kind, title: n.title, body: n.body, href: n.href, readAt: n.read ? at(n.time) : null, createdAt: at(n.time), isDemo: true })));
  await c.audit.insertMany([
    { _id: new ObjectId(), at: at("2026-11-24T16:42:00"), actorId: id("p-admin"), actor: "Rahim Uddin", action: "Verified business", target: "Jhinuk Recycle", isDemo: true },
    { _id: new ObjectId(), at: at("2026-11-24T11:05:00"), actorId: id("p-admin"), actor: "Rahim Uddin", action: "Assigned jury", target: "Best Sustainable Business → Ms. Tahira Islam", isDemo: true },
    { _id: new ObjectId(), at: at("2026-11-23T09:30:00"), actorId: null, actor: "System", action: "Opportunity auto-closed", target: "Youth Enterprise Loan info session", isDemo: true },
  ]);
  await c.reports.insertMany([
    { _id: new ObjectId(), subject: "Profile: “Quick Loan BD”", subjectType: "other", reason: "Spam or scam", reporters: 3, safeguarding: false, status: "Open" as const, ...base({}, "ur1", at("2026-11-24")) },
    { _id: new ObjectId(), subject: "Collaboration request from a new account", subjectType: "other", reason: "Harassment or unwanted contact", reporters: 1, safeguarding: false, status: "Open" as const, ...base({}, "ur2", at("2026-11-23")) },
    { _id: new ObjectId(), subject: "Event comment", subjectType: "other", reason: "Inappropriate content", reporters: 1, safeguarding: false, status: "Open" as const, ...base({}, "ur3", at("2026-11-21")) },
  ]);
  log("network, mentorship, notifications, moderation");
  return { users: users.length, personas: personas.map((p) => p.email) };
}
