/** Shape of the client store; shared by the server (initial hydration) and the browser store. */
import { emptyCatalog, type Catalog, type Lang, type Me, type MeState } from "@ysb/shared";

export type DemoState = Omit<MeState, "me" | "lang"> & {
  v: number;
  lang: Lang;
  me: Me | null;
  /** Kept for compatibility with prototype components: the signed-in user's id. */
  personaId: string | null;
  catalog: Catalog;
  /** Set when the catalog could not be loaded from the server (shown as an error, never replaced by demo data). */
  catalogError: string | null;
  stateError: string | null;
};

const guestFields = (): Omit<MeState, "me" | "lang" | "activeRole"> => ({
  connections: {}, incoming: [], follows: [], eventRegs: {}, mentorship: [], mentorAvailability: "open", savedOpps: [], savedFounders: [], oppApplied: {},
  awardApps: [], clubApps: [], clubJoin: {}, members: [], market: [], ideas: [], notifications: [], recentSearches: [], completedLessons: [],
  privacy: { profile: "public", contact: false, education: true, businesses: true, connections: "verified" },
  notifPrefs: {}, reports: [], courseCompletedAt: {}, clubGrowth: [], profileViews: [], profileEdits: {}, people: [],
});

export const initialState: DemoState = { v: 4, lang: "en", me: null, personaId: null, activeRole: null, ...guestFields(), catalog: emptyCatalog(), catalogError: null, stateError: null };

export function buildState(me: MeState | null, catalog: Catalog | null, catalogError: string | null = null, lang?: Lang): DemoState {
  return {
    ...initialState,
    ...(me ? { ...me, me: me.me, personaId: me.me.id, activeRole: me.activeRole, lang: me.lang } : { lang: lang ?? "en" }),
    catalog: catalog ?? emptyCatalog(),
    catalogError,
  };
}

