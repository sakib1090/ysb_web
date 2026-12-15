/**
 * OFFLINE DEMO STORE — used only by the single-file HTML build (no server, no database).
 * Same interface as src/lib/store.ts; state lives in this browser's localStorage and all records are fictional.
 * The production web app never loads this file.
 */
import { useSyncExternalStore, type ReactNode } from "react";
import {
  demoCatalog, personas, seedNotifications, businesses as seedBusinesses, slugify, DEMO_TODAY,
  type AwardApp, type Business, type Catalog, type ClubApp, type ClubMember, type Founder, type Lang, type MarketApp, type Me, type MentorReq,
  type NotificationItem, type Role, type Stage, type VerificationStatus, type ActivityReport, type Audit, type Idea, type EventReg, type ConnState,
} from "@ysb/shared";
import type { DemoState } from "../../src/lib/state-shape";

export type { ConnState, MentorReq, EventReg, AwardApp, ClubApp, MarketApp, Audit, Idea, ClubMember } from "@ysb/shared";
export { buildState, initialState, type DemoState } from "../../src/lib/state-shape";

export const isOffline = true;
export const demoMode = true;

type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> };
const ok = <T,>(data: T = undefined as T): Promise<Result<T>> => Promise.resolve({ ok: true, data });
const fail = (error: string): Promise<Result<never>> => Promise.resolve({ ok: false, error });

/** Raw persisted demo state (the original prototype shape). */
export type Raw = {
  v: number;
  lang: Lang;
  personaId: string | null;
  activeRole: Role | null;
  profileEdits: Record<string, Partial<Founder>>;
  createdBusinesses: Business[];
  businessEdits: Record<string, Partial<Business>>;
  connections: Record<string, ConnState>;
  incoming: { founderId: string; note: string; status: ConnState }[];
  follows: string[];
  eventRegs: Record<string, EventReg>;
  mentorship: MentorReq[];
  mentorAvailability: "open" | "limited" | "paused";
  savedOpps: string[];
  savedFounders: string[];
  oppApplied: Record<string, string>;
  awardApps: AwardApp[];
  clubApps: ClubApp[];
  clubJoin: Record<string, "Pending" | "Member">;
  members: ClubMember[];
  market: MarketApp[];
  ideas: Idea[];
  notifications: NotificationItem[];
  verification: Record<string, VerificationStatus>;
  userStatus: Record<string, "Active" | "Suspended">;
  contentStatus: Record<string, "Published" | "Draft" | "Unpublished">;
  audit: Audit[];
  recentSearches: string[];
  completedLessons: string[];
  privacy: DemoState["privacy"];
  notifPrefs: Record<string, boolean>;
  reports: ActivityReport[];
  resolvedReports: string[];
  settings: Record<string, boolean>;
  pendingReg: { name: string; minor: boolean } | null;
};

const now = () => new Date().toISOString();
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;

export const initialRaw: Raw = {
  v: 4, lang: "en", personaId: null, activeRole: null, profileEdits: {}, createdBusinesses: [], businessEdits: {},
  connections: { f6: "accepted", f5: "accepted", f11: "accepted", f9: "pending" },
  incoming: [
    { founderId: "f13", note: "Hi Nusrat — we're exploring campus pickup for fresh produce. Would love your advice.", status: "pending" },
    { founderId: "f8", note: "Fellow agritech founder from Rangpur. Keen to learn about your collection points.", status: "pending" },
  ],
  follows: ["f17", "f4"],
  eventRegs: { "webinar-pricing-unit-economics": { status: "Registered", at: "2026-11-20T10:00:00" }, "mymensingh-startup-expo-2026": { status: "Registered", at: "2026-10-01T10:00:00", attended: true } },
  mentorship: [
    { id: "mr1", mentorId: "m3", fromName: "Nusrat Jahan", fromId: "f1", topic: "Buyer contracts", message: "Looking for advice on structuring forward contracts with retail buyers.", status: "Scheduled", created: "2026-11-10", slot: "2026-11-28 · 6:00 PM" },
    { id: "mr2", mentorId: "m1", fromName: "Tasnim Ferdous", fromId: "f13", topic: "First 100 customers", message: "CampusKart has 300 sign-ups but few repeat buyers. How should we think about retention?", status: "Pending", created: "2026-11-22" },
    { id: "mr3", mentorId: "m1", fromName: "Mehedi Hasan Rony", fromId: "f8", topic: "Pricing", message: "How do I price a subscription for dairy farmers with seasonal income?", status: "Pending", created: "2026-11-23" },
    { id: "mr4", mentorId: "m1", fromName: "Fariha Tabassum", fromId: "f9", topic: "Sales hiring", message: "Hiring our first two field sales reps.", status: "Scheduled", created: "2026-11-12", slot: "2026-11-27 · 8:00 PM" },
    { id: "mr5", mentorId: "m1", fromName: "Rakibul Alam", fromId: "f12", topic: "Pricing", message: "Corporate lunch pricing review.", status: "Completed", created: "2026-10-20", slot: "2026-10-29 · 7:00 PM" },
  ],
  mentorAvailability: "open", savedOpps: ["green-delta-climate-grant"], savedFounders: [], oppApplied: { "padma-accelerator-cohort-5": "Application started" }, awardApps: [],
  clubApps: [
    { id: "ca1", institution: "Shapla Model School & College", type: "School", districtId: "gazipur", clubName: "Shapla Young Entrepreneurs", organiser: "Class XI student council (guardian consent on file)", advisor: "Mrs. Nasima Akter", motivation: "Introduce entrepreneurship through a school market day.", status: "Under review", created: "2026-11-02", minorsInvolved: true },
    { id: "ca2", institution: "Jamuna Business School", type: "University", districtId: "tangail", clubName: "JBS Startup Society", organiser: "Shakil Ahmed", advisor: "Dr. Moinul Haque", motivation: "Bring startup programming to Tangail.", status: "Submitted", created: "2026-11-19", minorsInvolved: false },
  ],
  clubJoin: {},
  members: [
    { id: "cm1", name: "Sadia Afrin", dept: "BBA", year: "4th", status: "Active", role: "President" },
    { id: "cm2", name: "Tanvir Hasan", dept: "CSE", year: "3rd", status: "Active", role: "Vice President" },
    { id: "cm3", name: "Rifat Karim", dept: "EEE", year: "3rd", status: "Active", role: "General Secretary" },
    { id: "cm4", name: "Maliha Rahman", dept: "Pharmacy", year: "2nd", status: "Active", role: "Treasurer" },
    { id: "cm5", name: "Shahriar Alam", dept: "CSE", year: "2nd", status: "Active" },
    { id: "cm6", name: "Nowshin Tabassum", dept: "Architecture", year: "1st", status: "Pending" },
    { id: "cm7", name: "Arafat Hossain", dept: "BBA", year: "1st", status: "Pending" },
    { id: "cm8", name: "Fahmida Yasmin", dept: "English", year: "4th", status: "Active" },
    { id: "cm9", name: "Ridwan Chowdhury", dept: "Civil", year: "Graduated", status: "Alumni" },
  ],
  market: [
    { id: "mk1", venture: "Tote Theory", owner: "Fahmida Yasmin", product: "Hand-printed tote bags", status: "Approved", sales: 14200 },
    { id: "mk2", venture: "CodeBuddy", owner: "Shahriar Alam", product: "Python tutoring sessions", status: "Approved", sales: 9000 },
    { id: "mk3", venture: "Pitha Ghar", owner: "Maliha Rahman", product: "Winter pitha boxes", status: "Approved", sales: 18650 },
    { id: "mk4", venture: "Clay & Co", owner: "Nowshin Tabassum", product: "Terracotta planters", status: "Applied" },
    { id: "mk5", venture: "ByteFix", owner: "Arafat Hossain", product: "Phone repair stall", status: "Applied" },
  ],
  ideas: [{ id: "id1", title: "Hostel laundry pickup", problem: "Students in private hostels lose hours every week to laundry.", stage: "Validating", created: "2026-11-02" }],
  notifications: seedNotifications, verification: {}, userStatus: {}, contentStatus: {},
  audit: [
    { id: "a1", at: "2026-11-24T16:42:00", actor: "Rahim Uddin", action: "Verified business", target: "Jhinuk Recycle" },
    { id: "a2", at: "2026-11-24T11:05:00", actor: "Rahim Uddin", action: "Assigned jury", target: "Best Sustainable Business → Ms. Tahira Islam" },
    { id: "a3", at: "2026-11-23T09:30:00", actor: "System", action: "Opportunity auto-closed", target: "Youth Enterprise Loan info session" },
  ],
  recentSearches: ["agritech", "Sylhet"], completedLessons: ["idea-validation-in-7-days:1", "idea-validation-in-7-days:2"],
  privacy: { profile: "public", contact: false, education: true, businesses: true, connections: "verified" },
  notifPrefs: { connection: true, event: true, mentorship: true, award: true, opportunity: true, announcement: true, email: false },
  reports: [
    { id: "r1", title: "October activity report", period: "Oct 2026", status: "Reviewed", created: "2026-11-03" },
    { id: "r2", title: "November activity report", period: "Nov 2026", status: "Draft", created: "2026-11-24" },
  ],
  resolvedReports: [],
  settings: { publicReg: true, schools: true, investorVis: true, messaging: false, emailNotif: false, twoFA: true },
  pendingReg: null,
};

const KEY = "ysb-demo-state";
let raw: Raw = initialRaw;
let loaded = false;
const listeners = new Set<() => void>();
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const s = window.localStorage.getItem(KEY);
    if (s) {
      const parsed = JSON.parse(s) as Raw;
      if (parsed.v === initialRaw.v) raw = { ...initialRaw, ...parsed };
    }
  } catch {
    /* storage unavailable */
  }
}
function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(raw));
  } catch {
    /* ignore */
  }
}
export function setRaw(fn: (s: Raw) => Raw) {
  load();
  raw = fn(raw);
  persist();
  cached = null;
  listeners.forEach((l) => l());
}
export const getRaw = () => (load(), raw);
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function rawBusinesses(s: Raw): Business[] {
  return [...seedBusinesses, ...s.createdBusinesses].map((b) => ({ ...b, ...s.businessEdits[b.id], verification: s.verification[b.id] ?? s.businessEdits[b.id]?.verification ?? b.verification }));
}

const series = (vals: number[]) => ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"].map((label, i) => ({ label, value: vals[i] }));

/** Derive the shared DemoState shape (same as the server-backed store) from the raw demo state. */
function derive(s: Raw): DemoState {
  const base = demoCatalog();
  const p = personas.find((x) => x.id === s.personaId) ?? null;
  const catalog: Catalog = {
    ...base,
    founders: base.founders.map((f) => ({ ...f, ...s.profileEdits[f.id], verification: s.verification[f.id] ?? f.verification })),
    businesses: rawBusinesses(s),
    mentors: base.mentors.map((m) => ({ ...m, availability: p?.mentorId === m.id ? s.mentorAvailability : m.availability, verified: (s.verification[m.id] ?? (m.verified ? "verified" : "pending")) === "verified" })),
  };
  const me: Me | null = p ? { ...p, isMinor: false, emailVerified: true, onboarded: true, verification: p.founderId ? catalog.founders.find((f) => f.id === p.founderId)?.verification : undefined } : null;
  const coord = s.activeRole === "district_coord" || s.activeRole === "division_coord";
  return {
    v: s.v, lang: s.lang, me, personaId: s.personaId, activeRole: s.activeRole, catalog, catalogError: null, stateError: null,
    connections: s.connections, incoming: s.incoming, follows: s.follows, eventRegs: s.eventRegs, mentorship: s.mentorship, mentorAvailability: s.mentorAvailability,
    savedOpps: s.savedOpps, savedFounders: s.savedFounders, oppApplied: s.oppApplied, awardApps: s.awardApps, clubApps: s.clubApps, clubJoin: s.clubJoin,
    members: s.members, market: s.market, ideas: s.ideas, notifications: s.notifications, recentSearches: s.recentSearches, completedLessons: s.completedLessons,
    privacy: s.privacy, notifPrefs: s.notifPrefs,
    reports: coord ? [...s.reports, { id: "rx1", title: "Surma Valley Entrepreneurs Club — November", period: "Nov 2026", status: "Submitted", created: "2026-11-23" }, { id: "rx2", title: "Barind Agripreneurs Forum — November", period: "Nov 2026", status: "Submitted", created: "2026-11-22" }] : s.reports,
    courseCompletedAt: {}, clubGrowth: series([180, 205, 221, 258, 294, 312]), profileViews: p?.founderId ? series([42, 58, 51, 77, 96, 128]) : [],
    profileEdits: s.profileEdits, people: [],
  };
}
let cached: DemoState | null = null;
const snap = () => {
  load();
  return (cached ??= derive(raw));
};

export function StoreProvider({ children }: { initial?: DemoState; children: ReactNode }) {
  return children;
}
export function useDemo<T>(selector: (s: DemoState) => T): T {
  return selector(useSyncExternalStore(subscribe, snap, snap));
}
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
export const getState = snap;
export const currentPersona = (s: DemoState) => s.me;
export const allBusinesses = (s: DemoState) => s.catalog.businesses;
export const useCatalog = () => useDemo((s) => s.catalog);
export const findPerson = (s: DemoState, id: string) => s.catalog.founders.find((f) => f.id === id);
export const refreshState = () => Promise.resolve();
export const refreshCatalog = () => Promise.resolve();

const notify = (s: Raw, n: Omit<NotificationItem, "id" | "time" | "read">): Raw => ({ ...s, notifications: [{ ...n, id: uid("nt"), time: now(), read: false }, ...s.notifications] });
export const auditRaw = (s: Raw, action: string, target: string): Raw => ({ ...s, audit: [{ id: uid("a"), at: now(), actor: personas.find((p) => p.id === s.personaId)?.name ?? "Demo user", action, target }, ...s.audit] });
const run = <T,>(fn: (s: Raw) => Raw, data?: T) => {
  setRaw(fn);
  return ok(data as T);
};
const loginPersona = (id: string) => {
  const p = personas.find((x) => x.id === id)!;
  setRaw((s) => ({ ...s, personaId: id, activeRole: p.roles[0] }));
  return snap().me!;
};

export const actions = {
  setLang: (lang: Lang) => setRaw((s) => ({ ...s, lang })),
  login: (email: string, password: string): Promise<Result<Me>> => {
    const p = personas.find((x) => x.email === email.trim().toLowerCase());
    if (!p || password !== "demo1234") return fail("Email or password is incorrect. Demo accounts use the password demo1234.");
    return ok(loginPersona(p.id));
  },
  demoLogin: (email: string): Promise<Result<Me>> => {
    const p = personas.find((x) => x.email === email);
    return p ? ok(loginPersona(p.id)) : fail("Demo account not found.");
  },
  register: (input: { name: string; email: string; password: string; dateOfBirth: string; guardianEmail?: string; acceptTerms: true }) => {
    const age = Math.floor((Date.parse(DEMO_TODAY) - Date.parse(input.dateOfBirth)) / (365.25 * 86400000));
    setRaw((s) => ({ ...s, pendingReg: { name: input.name, minor: age < 18 } }));
    // The offline demo signs new registrations into a populated sample account at the end of onboarding.
    return ok<{ me: Me }>({ me: { id: "new", name: input.name, email: input.email, roles: [], headline: "", districtId: "dhaka", isMinor: age < 18, emailVerified: false, onboarded: false } });
  },
  completeOnboarding: (input: { roles: Role[]; districtId?: string; interests?: string[] }) => {
    const map: Partial<Record<Role, string>> = { student: "p-student", founder: "p-founder", cofounder: "p-founder", mentor: "p-mentor", investor: "p-investor", club_admin: "p-club" };
    const p = personas.find((x) => x.id === (map[input.roles[0]] ?? "p-student"))!;
    loginPersona(p.id);
    toast("Profile set up", `Continuing with the ${p.name} sample account so you can explore a populated dashboard.`, "info");
    return ok<{ roles: Role[]; pendingAdmin: Role[] }>({ roles: p.roles, pendingAdmin: [] });
  },
  logout: async () => setRaw((s) => ({ ...s, personaId: null, activeRole: null })),
  forgotPassword: (_email: string) => ok(),
  resetPassword: (_token: string, _password: string) => fail("Password reset needs the server — this offline demo has none."),
  changePassword: (_c: string, _n: string) => fail("Password change is simulated in the offline demo."),
  verifyEmail: (_token: string) => fail("Email verification needs the server — this offline demo has none."),
  guardianConsent: (_token: string) => fail("Guardian consent needs the server — this offline demo has none."),
  resendVerification: () => ok(),
  switchRole: (role: Role) => run((s) => ({ ...s, activeRole: role })),
  resetDemo: () => setRaw((s) => ({ ...initialRaw, lang: s.lang })),

  editProfile: (founderId: string, patch: Partial<Founder>) => run((s) => ({ ...s, profileEdits: { ...s.profileEdits, [founderId]: { ...s.profileEdits[founderId], ...patch } } })),
  createBusiness: (input: { name: string; tagline: string; description: string; category: string; stage: Stage; districtId: string; founded: number; model: Business["model"]; website?: string; products: string[]; targetMarket?: string }, founderId?: string) => {
    const id = uid("b");
    const slug = slugify(input.name) + "-" + id.slice(-4);
    setRaw((s) =>
      notify(
        { ...s, createdBusinesses: [...s.createdBusinesses, { ...input, targetMarket: input.targetMarket ?? "", id, slug, industry: input.category, founderIds: [founderId ?? "f1"], team: [], achievements: [], verification: "pending", createdAt: DEMO_TODAY, ownerId: founderId }] },
        { title: `${input.name} created`, body: "Submitted for business verification. A verified badge appears only after admin approval.", kind: "verification", href: "/dashboard/businesses" },
      ),
    );
    return ok({ id, slug });
  },
  editBusiness: (id: string, patch: Partial<Business>) => run((s) => ({ ...s, businessEdits: { ...s.businessEdits, [id]: { ...s.businessEdits[id], ...patch } } })),
  addTeamMember: (businessId: string, member: { name: string; role: string }) =>
    run((s) => {
      const b = rawBusinesses(s).find((x) => x.id === businessId);
      return b ? { ...s, businessEdits: { ...s.businessEdits, [businessId]: { ...s.businessEdits[businessId], team: [...b.team, member] } } } : s;
    }),
  removeTeamMember: (businessId: string, name: string) =>
    run((s) => {
      const b = rawBusinesses(s).find((x) => x.id === businessId);
      return b ? { ...s, businessEdits: { ...s.businessEdits, [businessId]: { ...s.businessEdits[businessId], team: b.team.filter((m) => m.name !== name) } } } : s;
    }),

  connect: (founderId: string) => run((s) => ({ ...s, connections: { ...s.connections, [founderId]: "pending" } })),
  cancelConnect: (founderId: string) => run((s) => ({ ...s, connections: { ...s.connections, [founderId]: "cancelled" } })),
  removeConnection: (founderId: string) =>
    run((s) => {
      const c = { ...s.connections };
      delete c[founderId];
      return { ...s, connections: c };
    }),
  respondIncoming: (founderId: string, accept: boolean) =>
    run((s) => ({ ...s, incoming: s.incoming.map((r) => (r.founderId === founderId ? { ...r, status: accept ? "accepted" : "rejected" } : r)), connections: accept ? { ...s.connections, [founderId]: "accepted" } : s.connections })),
  toggleFollow: (founderId: string) => run((s) => ({ ...s, follows: s.follows.includes(founderId) ? s.follows.filter((x) => x !== founderId) : [...s.follows, founderId] })),
  collaborate: (_to: string, _kind: string, _message: string) => ok(),
  requestIntro: (_businessId: string, _note: string) => ok(),
  reportContent: (_input: { subject: string; subjectType?: string; subjectId?: string; reason: string; detail?: string }) => ok(),

  registerEvent: (slug: string, title: string, full: boolean, team?: string) => {
    setRaw((s) =>
      notify(
        { ...s, eventRegs: { ...s.eventRegs, [slug]: { status: full ? "Waitlisted" : "Registered", at: now(), team } } },
        { title: full ? `Waitlisted: ${title}` : `Registered: ${title}`, body: full ? "You'll be notified if a seat opens." : "Demo registration saved. No email is sent in the prototype.", kind: "event", href: `/events/${slug}` },
      ),
    );
    return ok({ status: full ? "Waitlisted" : "Registered" });
  },
  cancelEvent: (slug: string) => run((s) => ({ ...s, eventRegs: { ...s.eventRegs, [slug]: { ...s.eventRegs[slug], status: "Cancelled" } } })),

  requestMentorship: (mentorId: string, mentorName: string, topic: string, message: string) =>
    run((s) => {
      const p = personas.find((x) => x.id === s.personaId);
      return notify(
        { ...s, mentorship: [{ id: uid("mr"), mentorId, fromName: p?.name ?? "Demo user", fromId: p?.founderId ?? p?.id ?? "guest", topic, message, status: "Pending", created: DEMO_TODAY }, ...s.mentorship] },
        { title: `Request sent to ${mentorName}`, body: "Mentors choose whether to accept based on availability.", kind: "mentorship", href: "/dashboard/mentorship" },
      );
    }),
  setMentorship: (id: string, status: MentorReq["status"], slot?: string) => run((s) => ({ ...s, mentorship: s.mentorship.map((m) => (m.id === id ? { ...m, status, slot: slot ?? m.slot } : m)) })),
  mentorshipFeedback: (id: string, _rating: number | undefined, _comment?: string) => run((s) => ({ ...s, mentorship: s.mentorship.map((m) => (m.id === id ? { ...m, feedbackGiven: true } : m)) })),
  setAvailability: (a: DemoState["mentorAvailability"]) => run((s) => ({ ...s, mentorAvailability: a })),
  updateMentorProfile: (_patch: { expertise?: string[]; topics?: string[]; preferredStages?: Stage[] }) => ok(),

  toggleSaveOpp: (slug: string) => run((s) => ({ ...s, savedOpps: s.savedOpps.includes(slug) ? s.savedOpps.filter((x) => x !== slug) : [...s.savedOpps, slug] })),
  markOppApplied: (slug: string, status: string) => run((s) => ({ ...s, oppApplied: { ...s.oppApplied, [slug]: status } })),

  submitAward: (app: Omit<AwardApp, "id" | "status" | "submitted">) =>
    run((s) => notify({ ...s, awardApps: [...s.awardApps, { ...app, id: uid("aw"), status: "Submitted", submitted: DEMO_TODAY }] }, { title: "Award nomination submitted", body: "Next step: eligibility check by the awards secretariat.", kind: "award", href: "/dashboard/awards" }), { id: "" }),
  withdrawAward: (id: string) => run((s) => ({ ...s, awardApps: s.awardApps.filter((a) => a.id !== id) })),

  submitClubApp: (app: Omit<ClubApp, "id" | "status" | "created"> & { activities?: string; safeguardingLead?: string; safeguardingConfirmed?: boolean; institutionalApproval?: boolean }) =>
    run((s) => ({ ...s, clubApps: [{ id: uid("ca"), institution: app.institution, type: app.type, districtId: app.districtId, clubName: app.clubName, organiser: app.organiser, advisor: app.advisor, motivation: app.motivation, minorsInvolved: app.minorsInvolved, status: "Submitted", created: DEMO_TODAY }, ...s.clubApps] }), { id: "" }),
  joinClub: (clubId: string) => run((s) => ({ ...s, clubJoin: { ...s.clubJoin, [clubId]: "Pending" } })),
  setMember: (id: string, status: ClubMember["status"]) => run((s) => ({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, status } : m)) })),
  removeMember: (id: string) => run((s) => ({ ...s, members: s.members.filter((m) => m.id !== id) })),
  addMember: (m: Omit<ClubMember, "id">) => run((s) => ({ ...s, members: [...s.members, { ...m, id: uid("cm") }] })),
  requestCommitteeChange: (_note?: string) => ok(),
  setMarket: (id: string, patch: Partial<MarketApp>) => run((s) => ({ ...s, market: s.market.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  applyMarket: (m: { venture: string; product: string; owner?: string }) => run((s) => ({ ...s, market: [...s.market, { venture: m.venture, product: m.product, owner: m.owner ?? "Member", id: uid("mk"), status: "Applied" }] })),
  announceWinner: () => {
    const w = [...getRaw().market].filter((m) => m.sales).sort((a, b) => b.sales! - a.sales!)[0];
    return w ? ok({ venture: w.venture, sales: w.sales! }) : fail("Record sales before announcing a winner.");
  },
  addReport: (title: string, period: string, _highlights?: string) => run((s) => ({ ...s, reports: [{ id: uid("r"), title, period, status: "Draft", created: DEMO_TODAY }, ...s.reports] })),
  submitReport: (id: string) => run((s) => ({ ...s, reports: s.reports.map((r) => (r.id === id ? { ...r, status: "Submitted" } : r)) })),
  reviewReport: (id: string) => run((s) => ({ ...s, reports: s.reports.map((r) => (r.id === id ? { ...r, status: "Reviewed" } : r)) })),

  addIdea: (i: { title: string; problem: string; stage: "Idea" | "Validating" | "Building" }) => run((s) => ({ ...s, ideas: [{ ...i, id: uid("id"), created: DEMO_TODAY }, ...s.ideas] })),
  removeIdea: (id: string) => run((s) => ({ ...s, ideas: s.ideas.filter((x) => x.id !== id) })),
  toggleLesson: (key: string) => run((s) => ({ ...s, completedLessons: s.completedLessons.includes(key) ? s.completedLessons.filter((x) => x !== key) : [...s.completedLessons, key] })),

  markRead: (id: string) => run((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  markAllRead: () => run((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
  setPrivacy: (patch: Partial<DemoState["privacy"]>) => run((s) => ({ ...s, privacy: { ...s.privacy, ...patch } })),
  setNotifPref: (k: string, v: boolean) => run((s) => ({ ...s, notifPrefs: { ...s.notifPrefs, [k]: v } })),
  pushSearch: (q: string) => setRaw((s) => ({ ...s, recentSearches: [q, ...s.recentSearches.filter((x) => x !== q)].slice(0, 6) })),
  clearSearches: () => setRaw((s) => ({ ...s, recentSearches: [] })),
  sendContact: (_input: { name: string; email: string; topic: string; message: string }) => ok(),
  subscribe: (_email: string) => ok(),
  refresh: () => Promise.resolve([]),
};

export { toast, useToasts, type Toast } from "@ysb/ui/toast";
import { toast } from "@ysb/ui/toast";
