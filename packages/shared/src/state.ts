/**
 * The signed-in member's state, composed on the server by GET /api/v1/me/state.
 * Web and mobile hydrate their stores from this one shape, so both show the same data.
 * Keys follow the original prototype store: founder ids for people, slugs for events/opportunities.
 */
import type { Founder, NotificationItem, Role, VerificationStatus } from "./types";
import type { Lang } from "./format";

export type ConnState = "pending" | "accepted" | "rejected" | "cancelled";
export type MentorReq = { id: string; mentorId: string; fromName: string; fromId: string; topic: string; message: string; status: "Pending" | "Accepted" | "Declined" | "Scheduled" | "Completed" | "Withdrawn"; created: string; slot?: string; feedbackGiven?: boolean };
export type EventReg = { status: "Registered" | "Waitlisted" | "Cancelled"; team?: string; at: string; attended?: boolean; ticketCode?: string };
export type AwardApp = { id: string; categoryId: string; businessId: string; statement: string; status: "Draft" | "Submitted" | "Eligibility check" | "Under review" | "Shortlisted" | "Finalist" | "Winner" | "Not selected"; submitted: string; coi: boolean };
export type ClubApp = { id: string; institution: string; type: string; districtId: string; clubName: string; organiser: string; advisor: string; motivation: string; status: "Submitted" | "Under review" | "Approved" | "Rejected" | "More information required"; created: string; minorsInvolved: boolean };
export type MarketApp = { id: string; venture: string; owner: string; product: string; status: "Applied" | "Approved" | "Rejected"; sales?: number };
export type Audit = { id: string; at: string; actor: string; action: string; target: string };
export type Idea = { id: string; title: string; problem: string; stage: "Idea" | "Validating" | "Building"; created: string };
export type ClubMember = { id: string; name: string; dept: string; year: string; status: "Active" | "Pending" | "Alumni"; role?: string };
export type ActivityReport = { id: string; title: string; period: string; status: "Draft" | "Submitted" | "Reviewed"; created: string };
export type Privacy = { profile: "public" | "members" | "private"; contact: boolean; education: boolean; businesses: boolean; connections: "everyone" | "verified" | "none" };

/** The signed-in account, in the shape the prototype called a "persona". */
export type Me = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  headline: string;
  districtId: string;
  founderId?: string;
  mentorId?: string;
  clubId?: string;
  institution?: string;
  isMinor: boolean;
  emailVerified: boolean;
  onboarded: boolean;
  verification?: VerificationStatus;
};

export type MeState = {
  me: Me;
  activeRole: Role | null;
  lang: Lang;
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
  recentSearches: string[];
  completedLessons: string[];
  privacy: Privacy;
  notifPrefs: Record<string, boolean>;
  reports: ActivityReport[];
  /** Date (YYYY-MM-DD) each course was completed, by course slug. */
  courseCompletedAt: Record<string, string>;
  /** Club membership over the last 6 months (club members only). */
  clubGrowth: { label: string; value: number }[];
  /** Founder profile views per month (last 6 months), founders only. */
  profileViews: { label: string; value: number }[];
  /** Saved profile fields of members who have no founder profile, keyed by their user id. */
  profileEdits: Record<string, Partial<Founder>>;
  /** Profiles referenced by this state that are not in the public catalog (e.g. a student who sent a request). */
  people: Founder[];
};
