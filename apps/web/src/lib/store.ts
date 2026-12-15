"use client";
/**
 * Client store backed by the YSB API and MongoDB.
 *
 * Keeps the prototype's interface (`useDemo`, `actions`, `toast`) so components did not need to be redesigned:
 * - `useDemo(selector)` reads the signed-in member's state (GET /api/v1/me/state) plus the public catalog.
 * - Every `actions.*` call goes to a server endpoint. Simple toggles update the screen immediately and are
 *   rolled back (with an error toast) if the server rejects them; nothing is persisted in localStorage except
 *   the logged-out visitor's language choice.
 * - The first render is hydrated from data the root layout loaded on the server, so there is no flash of empty data.
 */
import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";
import {
  emptyCatalog,
  type AwardApp, type Business, type Catalog, type ClubApp, type ClubMember, type Founder, type Lang, type MarketApp, type Me, type MeState, type MentorReq, type Role, type Stage,
} from "@ysb/shared";
import { api, ApiClientError } from "./api";

export type { ConnState, MentorReq, EventReg, AwardApp, ClubApp, MarketApp, Audit, Idea, ClubMember } from "@ysb/shared";

export { buildState, initialState, type DemoState } from "./state-shape";
import { buildState, initialState, type DemoState } from "./state-shape";

// ───────── external store
let state: DemoState = initialState;
let booted = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export function setState(fn: (s: DemoState) => DemoState) {
  state = fn(state);
  emit();
}
export const getState = () => state;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const InitialCtx = createContext<DemoState | null>(null);

/** Root provider: seeds the store with server-loaded data so SSR and hydration render identical markup. */
export function StoreProvider({ initial, children }: { initial: DemoState; children: ReactNode }) {
  if (typeof window !== "undefined" && !booted) {
    booted = true;
    let lang = initial.lang;
    if (!initial.me) {
      try {
        const saved = window.localStorage.getItem("ysb-lang");
        if (saved === "bn" || saved === "en") lang = saved;
      } catch {
        /* storage unavailable */
      }
    }
    state = { ...initial, lang };
  }
  return createElement(InitialCtx.Provider, { value: initial }, children);
}

/** Subscribe to the store; derive values in the selector. */
export function useDemo<T>(selector: (s: DemoState) => T): T {
  const initial = useContext(InitialCtx);
  const s = useSyncExternalStore(subscribe, () => state, () => initial ?? state);
  return selector(s);
}

/** True once the client has mounted (used before client-side redirects). */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

// ───────── selectors
export function currentPersona(s: DemoState) {
  return s.me;
}
export function allBusinesses(s: DemoState): Business[] {
  return s.catalog.businesses;
}
export function useCatalog() {
  return useDemo((s) => s.catalog);
}
/** Profile lookup across the public catalog and people referenced by the member's own state. */
export function findPerson(s: DemoState, id: string): Founder | undefined {
  return s.catalog.founders.find((f) => f.id === id) ?? s.people.find((f) => f.id === id);
}

// ───────── server sync
export async function refreshState() {
  try {
    const me = await api<MeState>("GET", "/me/state");
    setState((s) => ({ ...s, ...me, me: me.me, personaId: me.me.id, activeRole: me.activeRole, lang: me.lang, stateError: null }));
  } catch (e) {
    if (e instanceof ApiClientError && e.status === 401) setState((s) => ({ ...buildState(null, s.catalog, s.catalogError, s.lang) }));
    else setState((s) => ({ ...s, stateError: e instanceof Error ? e.message : "Could not load your data." }));
  }
}
export async function refreshCatalog() {
  try {
    const catalog = await api<Catalog>("GET", "/catalog");
    setState((s) => ({ ...s, catalog, catalogError: null }));
  } catch (e) {
    setState((s) => ({ ...s, catalogError: e instanceof Error ? e.message : "Could not load directory data." }));
  }
}

type Result<T = unknown> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> };

/**
 * Run a server mutation. `optimistic` updates the screen immediately; on failure the server state is
 * re-fetched (rolling the change back) and an error toast is shown.
 */
async function mutate<T>(call: () => Promise<T>, opts: { optimistic?: (s: DemoState) => DemoState; catalog?: boolean; silent?: boolean; state?: boolean } = {}): Promise<Result<T>> {
  if (opts.optimistic) setState(opts.optimistic);
  try {
    const data = await call();
    await Promise.all([opts.state === false ? null : state.me ? refreshState() : null, opts.catalog ? refreshCatalog() : null]);
    return { ok: true, data };
  } catch (e) {
    const err = e instanceof ApiClientError ? e : new ApiClientError(0, "error", "Something went wrong. Please try again.");
    if (opts.optimistic && state.me) await refreshState();
    if (!opts.silent) toast("Couldn't save that", err.message, "error");
    return { ok: false, error: err.message, fields: err.fields };
  }
}

const enc = encodeURIComponent;
const notLoggedIn = (): Promise<Result<never>> => {
  toast("Log in to continue", undefined, "info");
  return Promise.resolve({ ok: false, error: "Please log in to continue." });
};

// ───────── actions (each maps to an API endpoint — see docs/API.md)
export const actions = {
  setLang: (lang: Lang) => {
    setState((s) => ({ ...s, lang }));
    try {
      window.localStorage.setItem("ysb-lang", lang);
    } catch {
      /* ignore */
    }
    if (state.me) void mutate(() => api("PATCH", "/me/preferences", { lang }), { silent: true, state: false });
  },

  // auth
  login: async (email: string, password: string) => {
    const r = await mutate(() => api<{ me: Me }>("POST", "/auth/login", { email, password }), { silent: true, state: false });
    if (r.ok) await Promise.all([refreshState(), refreshCatalog()]);
    return r.ok ? ({ ok: true, data: state.me! } as Result<Me>) : r;
  },
  demoLogin: async (email: string) => {
    const r = await mutate(() => api<{ me: Me }>("POST", "/auth/demo-login", { email }), { silent: true, state: false });
    if (r.ok) await Promise.all([refreshState(), refreshCatalog()]);
    return r.ok ? ({ ok: true, data: state.me! } as Result<Me>) : r;
  },
  register: async (input: { name: string; email: string; password: string; dateOfBirth: string; guardianEmail?: string; acceptTerms: true }) => {
    const r = await mutate(() => api<{ me: Me }>("POST", "/auth/register", input), { silent: true, state: false });
    if (r.ok) await refreshState();
    return r;
  },
  completeOnboarding: async (input: { roles: Role[]; districtId?: string; interests?: string[] }) => {
    const r = await mutate(() => api<{ roles: Role[]; pendingAdmin: Role[] }>("POST", "/me/onboarding", input), { catalog: true, silent: true });
    return r;
  },
  logout: async () => {
    await api("POST", "/auth/logout").catch(() => undefined);
    setState((s) => buildState(null, s.catalog, s.catalogError, s.lang));
    void refreshCatalog();
  },
  forgotPassword: (email: string) => mutate(() => api("POST", "/auth/forgot-password", { email }), { silent: true, state: false }),
  resetPassword: (token: string, password: string) => mutate(() => api("POST", "/auth/reset-password", { token, password }), { silent: true, state: false }),
  changePassword: (currentPassword: string, newPassword: string) => mutate(() => api("POST", "/auth/change-password", { currentPassword, newPassword }), { silent: true }),
  verifyEmail: (token: string) => mutate(() => api("POST", "/auth/verify-email", { token }), { silent: true }),
  guardianConsent: (token: string) => mutate(() => api("POST", "/auth/guardian-consent", { token }), { silent: true, state: false }),
  resendVerification: () => mutate(() => api("PUT", "/auth/verify-email")),
  switchRole: (role: Role) => mutate(() => api("PATCH", "/me/preferences", { activeRole: role }), { optimistic: (s) => ({ ...s, activeRole: role }), state: false }),
  /** Demo reset only exists in the offline demo build. */
  resetDemo: () => undefined,

  // profile & businesses
  editProfile: (_key: string, patch: Partial<Founder>) => {
    const { headline, bio, districtId, institution, education, skills, interests, languages } = patch;
    return mutate(() => api("PATCH", "/me/profile", { headline, bio, districtId, institution, education, skills, interests, languages }), { catalog: true });
  },
  createBusiness: (input: { name: string; tagline: string; description: string; category: string; stage: Stage; districtId: string; founded: number; model: Business["model"]; website?: string; products: string[]; targetMarket?: string }, _founderId?: string) =>
    mutate(() => api<{ id: string; slug: string }>("POST", "/businesses", input), { catalog: true }),
  editBusiness: (id: string, patch: Partial<Business>) => {
    const { name, tagline, description, category, industry, stage, model, districtId, founded, website, products, targetMarket } = patch;
    return mutate(() => api("PATCH", `/businesses/${id}`, { name, tagline, description, category, industry, stage, model, districtId, founded, website, products, targetMarket }), { catalog: true });
  },
  addTeamMember: (businessId: string, member: { name: string; role: string }) => mutate(() => api("POST", `/businesses/${businessId}/team`, member), { catalog: true, state: false }),
  removeTeamMember: (businessId: string, name: string) => mutate(() => api("DELETE", `/businesses/${businessId}/team?name=${enc(name)}`), { catalog: true, state: false }),

  // networking
  connect: (key: string) => (!state.me ? notLoggedIn() : mutate(() => api("POST", `/people/${key}/connection`, {}), { optimistic: (s) => ({ ...s, connections: { ...s.connections, [key]: "pending" } }) })),
  cancelConnect: (key: string) => mutate(() => api("DELETE", `/people/${key}/connection?mode=cancel`), { optimistic: (s) => ({ ...s, connections: { ...s.connections, [key]: "cancelled" } }) }),
  removeConnection: (key: string) =>
    mutate(() => api("DELETE", `/people/${key}/connection?mode=remove`), {
      optimistic: (s) => {
        const c = { ...s.connections };
        delete c[key];
        return { ...s, connections: c };
      },
    }),
  respondIncoming: (key: string, accept: boolean) =>
    mutate(() => api("POST", `/people/${key}/respond`, { accept }), {
      optimistic: (s) => ({ ...s, incoming: s.incoming.map((r) => (r.founderId === key ? { ...r, status: accept ? "accepted" : "rejected" } : r)), connections: accept ? { ...s.connections, [key]: "accepted" } : s.connections }),
    }),
  toggleFollow: (key: string) => {
    const on = state.follows.includes(key);
    return mutate(() => api(on ? "DELETE" : "PUT", `/people/${key}/follow`), { optimistic: (s) => ({ ...s, follows: on ? s.follows.filter((x) => x !== key) : [...s.follows, key] }) });
  },
  collaborate: (toFounderId: string, kind: string, message: string) => mutate(() => api("POST", "/collaboration-requests", { toFounderId, kind, message }), { state: false }),
  requestIntro: (businessId: string, note: string) => mutate(() => api("POST", "/intro-requests", { businessId, note }), { state: false }),
  reportContent: (input: { subject: string; subjectType?: string; subjectId?: string; reason: string; detail?: string }) => mutate(() => api("POST", "/reports", input), { state: false }),

  // events
  registerEvent: (slug: string, _title: string, _full: boolean, team?: string) => mutate(() => api<{ status: string }>("POST", `/events/${slug}/registration`, { team, consent: true }), { catalog: true }),
  cancelEvent: (slug: string) =>
    mutate(() => api("DELETE", `/events/${slug}/registration`), { catalog: true, optimistic: (s) => (s.eventRegs[slug] ? { ...s, eventRegs: { ...s.eventRegs, [slug]: { ...s.eventRegs[slug], status: "Cancelled" } } } : s) }),

  // mentorship
  requestMentorship: (mentorId: string, _mentorName: string, topic: string, message: string) => mutate(() => api("POST", "/mentorship-requests", { mentorId, topic, message })),
  setMentorship: (id: string, status: MentorReq["status"], slot?: string) =>
    mutate(() => api("PATCH", `/mentorship-requests/${id}`, { status, slot }), { catalog: status === "Completed", optimistic: (s) => ({ ...s, mentorship: s.mentorship.map((m) => (m.id === id ? { ...m, status, slot: slot ?? m.slot } : m)) }) }),
  mentorshipFeedback: (id: string, rating: number | undefined, comment?: string) => mutate(() => api("POST", `/mentorship-requests/${id}/feedback`, { rating, comment })),
  setAvailability: (availability: DemoState["mentorAvailability"]) => mutate(() => api("PATCH", "/mentor/profile", { availability }), { catalog: true, optimistic: (s) => ({ ...s, mentorAvailability: availability }) }),
  updateMentorProfile: (patch: { expertise?: string[]; topics?: string[]; preferredStages?: Stage[] }) => mutate(() => api("PATCH", "/mentor/profile", patch), { catalog: true, state: false }),

  // opportunities
  toggleSaveOpp: (slug: string) => {
    if (!state.me) return notLoggedIn();
    const on = state.savedOpps.includes(slug);
    return mutate(() => api(on ? "DELETE" : "PUT", `/opportunities/${slug}/save`), { optimistic: (s) => ({ ...s, savedOpps: on ? s.savedOpps.filter((x) => x !== slug) : [...s.savedOpps, slug] }) });
  },
  markOppApplied: (slug: string, status: string) => mutate(() => api("PUT", `/opportunities/${slug}/application`, { status }), { optimistic: (s) => ({ ...s, oppApplied: { ...s.oppApplied, [slug]: status } }) }),

  // awards
  submitAward: (app: Omit<AwardApp, "id" | "status" | "submitted">) => mutate(() => api<{ id: string }>("POST", "/award-nominations", { categoryId: app.categoryId, businessId: app.businessId, statement: app.statement, coi: true })),
  withdrawAward: (id: string) => mutate(() => api("DELETE", `/award-nominations/${id}`), { optimistic: (s) => ({ ...s, awardApps: s.awardApps.filter((a) => a.id !== id) }) }),

  // campus
  submitClubApp: (app: Omit<ClubApp, "id" | "status" | "created"> & { activities?: string; safeguardingLead?: string; safeguardingConfirmed?: boolean; institutionalApproval?: boolean }) =>
    mutate(() => api<{ id: string }>("POST", "/campus-applications", app), { silent: true }),
  joinClub: (clubId: string) => (!state.me ? notLoggedIn() : mutate(() => api("POST", `/clubs/${clubId}/join`), { optimistic: (s) => ({ ...s, clubJoin: { ...s.clubJoin, [clubId]: "Pending" } }) })),
  setMember: (id: string, status: ClubMember["status"]) => mutate(() => api("PATCH", `/club/members/${id}`, { status }), { catalog: true, optimistic: (s) => ({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, status } : m)) }) }),
  removeMember: (id: string) => mutate(() => api("DELETE", `/club/members/${id}`), { catalog: true, optimistic: (s) => ({ ...s, members: s.members.filter((m) => m.id !== id) }) }),
  addMember: (m: Omit<ClubMember, "id">) => mutate(() => api("POST", "/club/members", { name: m.name, dept: m.dept, year: m.year, status: m.status }), { catalog: true }),
  requestCommitteeChange: (note?: string) => mutate(() => api("POST", "/club/committee-requests", { note }), { state: false }),
  setMarket: (id: string, patch: Partial<MarketApp>) => mutate(() => api("PATCH", `/club/market/${id}`, { status: patch.status === "Applied" ? undefined : patch.status, sales: patch.sales }), { optimistic: (s) => ({ ...s, market: s.market.map((m) => (m.id === id ? { ...m, ...patch } : m)) }) }),
  applyMarket: (m: { venture: string; product: string; owner?: string }) => mutate(() => api("POST", "/club/market", { venture: m.venture, product: m.product })),
  announceWinner: () => mutate(() => api<{ venture: string; sales: number }>("POST", "/club/market/announce"), { catalog: true }),
  addReport: (title: string, period: string, highlights?: string) => mutate(() => api("POST", "/activity-reports", { title, period, highlights })),
  submitReport: (id: string) => mutate(() => api("PATCH", `/activity-reports/${id}`, { status: "Submitted" }), { optimistic: (s) => ({ ...s, reports: s.reports.map((r) => (r.id === id ? { ...r, status: "Submitted" } : r)) }) }),
  reviewReport: (id: string) => mutate(() => api("PATCH", `/activity-reports/${id}`, { status: "Reviewed" }), { optimistic: (s) => ({ ...s, reports: s.reports.map((r) => (r.id === id ? { ...r, status: "Reviewed" } : r)) }) }),

  // ideas & learning
  addIdea: (i: { title: string; problem: string; stage: "Idea" | "Validating" | "Building" }) => mutate(() => api("POST", "/ideas", i)),
  removeIdea: (id: string) => mutate(() => api("DELETE", `/ideas/${id}`), { optimistic: (s) => ({ ...s, ideas: s.ideas.filter((x) => x.id !== id) }) }),
  toggleLesson: (key: string) => {
    if (!state.me) return notLoggedIn();
    const [slug, n] = key.split(":");
    const done = state.completedLessons.includes(key);
    return mutate(() => api("PUT", `/learning/${slug}/progress`, { lesson: Number(n), done: !done }), {
      optimistic: (s) => ({ ...s, completedLessons: done ? s.completedLessons.filter((x) => x !== key) : [...s.completedLessons, key] }),
    });
  },

  // notifications & preferences
  markRead: (id: string) => mutate(() => api("POST", `/notifications/${id}/read`), { optimistic: (s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }), state: false }),
  markAllRead: () => mutate(() => api("POST", "/notifications/all/read"), { optimistic: (s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }), state: false }),
  setPrivacy: (patch: Partial<DemoState["privacy"]>) => mutate(() => api("PATCH", "/me/preferences", { privacy: patch }), { catalog: true, optimistic: (s) => ({ ...s, privacy: { ...s.privacy, ...patch } }) }),
  setNotifPref: (k: string, v: boolean) => mutate(() => api("PATCH", "/me/preferences", { notifPrefs: { [k]: v } }), { optimistic: (s) => ({ ...s, notifPrefs: { ...s.notifPrefs, [k]: v } }), state: false }),
  pushSearch: (q: string) => {
    setState((s) => ({ ...s, recentSearches: [q, ...s.recentSearches.filter((x) => x !== q)].slice(0, 6) }));
    if (state.me) void mutate(() => api("PATCH", "/me/preferences", { pushSearch: q.slice(0, 80) }), { silent: true, state: false });
  },
  clearSearches: () => {
    setState((s) => ({ ...s, recentSearches: [] }));
    if (state.me) void mutate(() => api("PATCH", "/me/preferences", { clearSearches: true }), { silent: true, state: false });
  },
  sendContact: (input: { name: string; email: string; topic: string; message: string }) => mutate(() => api("POST", "/contact", input), { silent: true, state: false }),
  subscribe: (email: string) => mutate(() => api("POST", "/newsletter", { email }), { silent: true, state: false }),
  refresh: () => Promise.all([state.me ? refreshState() : null, refreshCatalog()]),
};

// ───────── toast (ephemeral)
export { toast, useToasts, type Toast } from "@ysb/ui/toast";
import { toast } from "@ysb/ui/toast";

export const isOffline = false;
export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
