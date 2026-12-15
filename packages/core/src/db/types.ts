/**
 * MongoDB document shapes for YSB.
 * Field names follow `packages/shared/src/types.ts` so serializers stay thin.
 * Every collection uses ObjectId `_id`; API responses expose it as `id` (hex string).
 */
import type { Section, Seo, Workflow, PageTemplate, NavItem, WebsiteSettings } from "@ysb/shared";
import type { ObjectId } from "mongodb";
import type {
  Business, EventType, FounderType, InstitutionType, NotificationItem, OpportunityType, Role, Stage, VerificationStatus,
} from "@ysb/shared";

export type PublishStatus = "Published" | "Draft" | "Unpublished" | "Scheduled";
export type Visibility = "public" | "members" | "private";
export type ConnectionPolicy = "everyone" | "verified" | "none";

type Base = { _id: ObjectId; createdAt: Date; updatedAt: Date };
/** Records created by `npm run db:seed` carry `isDemo: true` and their original prototype id. */
type Seeded = { isDemo?: boolean; legacyId?: string };

export type RoleScope = { role: Role; scopeType: "club" | "district" | "division"; scopeId: string };

export type UserDoc = Base & Seeded & {
  email: string; // stored lower-case
  passwordHash: string | null; // null = cannot log in with a password (e.g. seeded directory-only profiles)
  name: string;
  dateOfBirth: Date | null;
  isMinor: boolean;
  guardianEmail?: string;
  guardianConsentAt?: Date | null;
  emailVerifiedAt?: Date | null;
  status: "Active" | "Suspended";
  roles: Role[];
  scopes: RoleScope[];
  onboarded: boolean;
  headline: string;
  districtId: string;
  institution?: string;
  clubId?: ObjectId | null;
  founderProfileId?: ObjectId | null;
  mentorProfileId?: ObjectId | null;
  locale: "en" | "bn";
  privacy: { profile: Visibility; contact: boolean; education: boolean; businesses: boolean; connections: ConnectionPolicy };
  /** Profile fields for members without a founder profile (students, coordinators…). */
  memberProfile?: { bio?: string; education?: string; skills?: string[]; interests?: string[]; languages?: string[] };
  notifPrefs: Record<string, boolean>;
  recentSearches: string[];
  failedLogins?: number;
  lockedUntil?: Date | null;
  deletedAt?: Date | null;
  /** IANA timezone, e.g. "Asia/Dhaka". Backfilled by migration 0001. */
  timezone?: string;
  /** Admin two-factor authentication (TOTP, RFC 6238). The secret is AES-256-GCM encrypted at rest. */
  totp?: { secretEnc: string; enabledAt: Date | null; recoveryHashes: string[]; lastStep?: number } | null;
  /** Set while a self-service deletion request is in its grace period. */
  deletionScheduledFor?: Date | null;
};

export type SessionDoc = {
  _id: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  client: "web" | "mobile" | "admin";
  activeRole: Role | null;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  ip?: string;
  userAgent?: string;
  /** When this session last passed a two-factor check. Admin permissions require it. */
  mfaAt?: Date | null;
};

export type AuthTokenDoc = {
  _id: ObjectId;
  tokenHash: string;
  kind: "password_reset" | "email_verify" | "guardian_consent";
  userId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
  usedAt?: Date | null;
};

export type FounderProfileDoc = Base & Seeded & {
  userId: ObjectId;
  slug: string;
  name: string;
  headline: string;
  bio: string;
  districtId: string;
  institution: string;
  education: string;
  founderType: FounderType;
  skills: string[];
  interests: string[];
  languages: string[];
  achievements: string[];
  verification: VerificationStatus;
  joined: string; // ISO date (YYYY-MM-DD)
  openToCofounder?: boolean;
  mentorshipInterests?: string[];
};

export type BusinessDoc = Base & Seeded & {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  industry: string;
  model: Business["model"];
  stage: Stage;
  districtId: string;
  founded: number;
  founderIds: ObjectId[]; // founder_profiles._id
  ownerUserId?: ObjectId | null; // creator; may edit
  team: { name: string; role: string }[];
  products: string[];
  targetMarket: string;
  achievements: string[];
  verification: VerificationStatus;
  website?: string;
  featured?: boolean;
  investorVisible?: boolean;
  deletedAt?: Date | null;
};

export type MentorProfileDoc = Base & Seeded & {
  userId: ObjectId;
  slug: string;
  name: string;
  title: string;
  org: string;
  expertise: string[];
  industries: string[];
  years: number;
  bio: string;
  topics: string[];
  availability: "open" | "limited" | "paused";
  preferredStages: Stage[];
  districtId: string;
  sessionsBase: number; // sessions completed before the platform record began (seed only)
  verification: VerificationStatus;
};

export type InstitutionDoc = Base & Seeded & {
  slug: string;
  name: string;
  type: InstitutionType;
  districtId: string;
  website: string;
  clubStatus: "active" | "pending" | "none";
  students: number;
  verification: VerificationStatus;
};

export type ClubDoc = Base & Seeded & {
  slug: string;
  name: string;
  institutionId: ObjectId;
  founded: number;
  membersBase: number; // headcount recorded before platform membership records (seed only)
  president: string;
  vicePresident: string;
  generalSecretary: string;
  facultyAdvisor: string;
  activities: string[];
  marketsHeld: number;
  status: "Active" | "Suspended";
};

export type ClubMemberDoc = Base & Seeded & {
  clubId: ObjectId;
  userId?: ObjectId | null;
  name: string;
  dept: string;
  year: string;
  status: "Active" | "Pending" | "Alumni";
  role?: string;
};

export type MarketStallDoc = Base & Seeded & {
  clubId: ObjectId;
  period: string; // e.g. "2026-12"
  venture: string;
  owner: string;
  ownerUserId?: ObjectId | null;
  product: string;
  status: "Applied" | "Approved" | "Rejected";
  sales?: number;
  isWinner?: boolean;
};

export type ActivityReportDoc = Base & Seeded & {
  clubId?: ObjectId | null;
  districtId: string;
  createdBy?: ObjectId | null;
  title: string;
  period: string;
  highlights?: string;
  status: "Draft" | "Submitted" | "Reviewed";
  created: string;
  reviewedBy?: ObjectId | null;
};

export type CampusApplicationDoc = Base & Seeded & {
  institution: string;
  type: string;
  districtId: string;
  clubName: string;
  organiser: string;
  advisor: string;
  motivation: string;
  activities?: string;
  safeguardingLead?: string;
  safeguardingConfirmed?: boolean;
  institutionalApproval?: boolean;
  minorsInvolved: boolean;
  status: "Submitted" | "Under review" | "Approved" | "Rejected" | "More information required";
  created: string;
  submittedBy?: ObjectId | null;
  reviewerId?: ObjectId | null;
};

export type IdeaDoc = Base & { userId: ObjectId; title: string; problem: string; stage: "Idea" | "Validating" | "Building"; created: string };

export type EventDoc = Base & Seeded & {
  slug: string;
  title: string;
  type: EventType;
  date: string;
  time: string;
  venue: string;
  districtId: string;
  mode: "In person" | "Online" | "Hybrid";
  organizer: string;
  capacity: number;
  registeredBase: number; // registrations recorded before the platform (seed only)
  liveRegistered: number; // atomic counter of current "Registered" registrations (capacity checks)
  deadline: string;
  summary: string;
  agenda: { time: string; title: string }[];
  speakers: { name: string; role: string }[];
  eligibility: string;
  teamRegistration?: boolean;
  feeBDT: number;
  status: PublishStatus;
  createdBy?: ObjectId | null;
};

export type EventRegistrationDoc = Base & Seeded & {
  eventId: ObjectId;
  userId: ObjectId;
  status: "Registered" | "Waitlisted" | "Cancelled";
  team?: string;
  guardianConsent: boolean;
  ticketCode: string;
  attendedAt?: Date | null;
  checkedInBy?: ObjectId | null;
};

export type OpportunityDoc = Base & Seeded & {
  slug: string;
  title: string;
  org: string;
  type: OpportunityType;
  description: string;
  eligibility: string;
  deadline: string;
  location: string;
  amountBDT?: number;
  documents: string[];
  status: "Open" | "Closing soon" | "Closed";
  publish: PublishStatus;
};

export type OpportunityTrackDoc = Base & { userId: ObjectId; opportunityId: ObjectId; saved: boolean; appStatus?: string | null };

export type LearningDoc = Base & Seeded & {
  slug: string;
  title: string;
  topic: string;
  format: "Article" | "Guide" | "Video" | "Workshop" | "Template" | "Course";
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  lessons?: number;
  body?: string;
  publish: PublishStatus;
};

export type CourseProgressDoc = Base & { userId: ObjectId; resourceSlug: string; completed: number[]; completedAt?: Date | null };

/** Pending (unpublished) edits of a news article or story. Top-level fields are always the live version. */
export type ArticleDraft = {
  title: string;
  slug: string;
  category: string;
  author: string;
  excerpt: string;
  bodyMd: string;
  coverMediaId?: string | null;
  featured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  canonical?: string;
  noindex?: boolean;
};

/** Workflow fields shared by CMS-managed documents (pages, news, stories). */
export type WorkflowFields = {
  workflow?: Workflow;
  draft?: Record<string, unknown> | null;
  scheduledAt?: Date | null;
  reviewNote?: string | null;
  reviewRequestedBy?: ObjectId | null;
  reviewRequestedAt?: Date | null;
  approvedBy?: ObjectId | null;
  publishedAt?: Date | null;
  publishedBy?: ObjectId | null;
  updatedBy?: ObjectId | null;
  version?: number;
};

export type StoryDoc = Base & Seeded & WorkflowFields & {
  bodyMd?: string;
  coverMediaId?: string | null;
  featured?: boolean;
  canonical?: string;
  noindex?: boolean;
  slug: string;
  title: string;
  category: string;
  author: string;
  date: string;
  excerpt: string;
  body: string[];
  founderId?: ObjectId | null;
  businessId?: ObjectId | null;
  minutes: number;
  publish: PublishStatus;
  submittedBy?: ObjectId | null; // community submissions → moderation queue
  seoTitle?: string;
  seoDescription?: string;
};

export type NewsDoc = Base & Seeded & WorkflowFields & {
  slug: string;
  title: string;
  date: string;
  category: string;
  excerpt: string;
  /** Markdown. */
  body?: string;
  author?: string;
  coverMediaId?: string | null;
  featured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  canonical?: string;
  noindex?: boolean;
  publish: PublishStatus;
};

export type PageDoc = Base & Seeded & { key: string; title: string; slug: string; body?: string; publish: PublishStatus };

export type AwardEditionDoc = Base & Seeded & {
  year: number;
  name: string;
  status: string;
  timeline: { label: string; date: string; done: boolean }[];
  resultsLocked: boolean;
};

export type AwardCategoryDoc = Base & Seeded & { key: string; editionYear: number; name: string; description: string; criteria: string[]; order: number };

export type NominationDoc = Base & Seeded & {
  categoryKey: string;
  businessId: ObjectId;
  founderId: ObjectId; // founder profile
  nominatorUserId?: ObjectId | null;
  statement: string;
  coi: boolean;
  status: "Draft" | "Submitted" | "Eligibility check" | "Under review" | "Shortlisted" | "Finalist" | "Winner" | "Not selected" | "Withdrawn";
  submitted: string;
};

export type JuryMemberDoc = Base & Seeded & { name: string; expertise: string; coi: string; userId?: ObjectId | null; assignedBase: number; completedBase: number };

/** Evaluation is immutable once `submittedAt` is set; corrections create a new row with `supersedesId`. */
export type JuryAssignmentDoc = Base & Seeded & {
  juryId: ObjectId;
  nominationId: ObjectId;
  coiConfirmed: boolean;
  recused: boolean;
  scores?: Record<string, number> | null;
  comment?: string;
  submittedAt?: Date | null;
  supersedesId?: ObjectId | null;
  correctionReason?: string;
  assignedBy?: ObjectId | null;
};

export type HallOfFameDoc = Base & Seeded & { year: number; category: string; founderId: ObjectId; businessId: ObjectId };

export type MentorshipRequestDoc = Base & Seeded & {
  mentorId: ObjectId; // mentor profile
  menteeUserId: ObjectId;
  fromName: string;
  fromFounderId?: ObjectId | null;
  topic: string;
  message: string;
  status: "Pending" | "Accepted" | "Declined" | "Scheduled" | "Completed" | "Withdrawn";
  created: string;
  slot?: string;
  feedback?: { rating?: number; comment?: string; at: Date } | null;
};

export type ConnectionDoc = Base & Seeded & {
  requesterId: ObjectId; // users
  addresseeId: ObjectId;
  status: "pending" | "accepted" | "rejected" | "cancelled";
  note?: string;
  respondedAt?: Date | null;
};

export type FollowDoc = { _id: ObjectId; followerId: ObjectId; followeeId: ObjectId; createdAt: Date; isDemo?: boolean };
export type SavedProfileDoc = { _id: ObjectId; userId: ObjectId; founderId: ObjectId; createdAt: Date };

export type CollaborationRequestDoc = Base & { fromId: ObjectId; toId: ObjectId; kind: string; message: string; status: "pending" | "accepted" | "rejected" };
export type IntroRequestDoc = Base & { investorId: ObjectId; businessId: ObjectId; note: string; status: "pending" | "accepted" | "declined" };

export type UserReportDoc = Base & Seeded & {
  reporterId?: ObjectId | null;
  subjectType: string;
  subjectId?: string;
  subject: string;
  reason: string;
  detail?: string;
  safeguarding: boolean;
  status: "Open" | "Dismissed" | "Actioned";
  reporters: number;
  resolvedBy?: ObjectId | null;
};

export type NotificationDoc = { _id: ObjectId; userId: ObjectId; kind: NotificationItem["kind"]; title: string; body: string; href?: string; readAt: Date | null; createdAt: Date; isDemo?: boolean };

/** Append-only. The application never updates or deletes these documents. */
export type AuditDoc = { _id: ObjectId; at: Date; actorId: ObjectId | null; actor: string; action: string; target: string; targetType?: string; targetId?: string; meta?: Record<string, unknown>; ip?: string; isDemo?: boolean };

export type SettingDoc = { _id: string; value: unknown; updatedBy: ObjectId | null; updatedAt: Date };

export type VerificationDecisionDoc = { _id: ObjectId; subjectType: "founder" | "business" | "mentor" | "institution"; subjectId: ObjectId; status: VerificationStatus; note?: string; reviewerId: ObjectId; at: Date };

export type ProfileViewDoc = { _id: ObjectId; founderId: ObjectId; month: string; count: number };

export type RateLimitDoc = { _id: string; count: number; expiresAt: Date };

export type CommitteeChangeDoc = Base & { clubId: ObjectId; requestedBy: ObjectId; note: string; status: "Pending" | "Approved" | "Rejected" };

export type ContactMessageDoc = { _id: ObjectId; name: string; email: string; topic: string; message: string; userId?: ObjectId | null; status: "New" | "Handled"; createdAt: Date };
export type NewsletterDoc = { _id: ObjectId; email: string; createdAt: Date; unsubscribedAt?: Date | null };

/** Applied schema/data migrations (`npm run db:migrate`). */
export type MigrationDoc = { _id: string; description: string; appliedAt: Date; changed: number; durationMs: number };

export type JobKind = "email.send" | "push.send" | "account.delete" | "retention.sweep" | "safeguarding.sla" | "cms.publish_scheduled" | "announcement.notify";
export type JobDoc = {
  _id: ObjectId;
  kind: JobKind;
  payload: Record<string, unknown>;
  status: "queued" | "running" | "done" | "failed";
  runAt: Date;
  attempts: number;
  maxAttempts: number;
  lockedUntil?: Date | null;
  lastError?: string;
  dedupeKey?: string;
  createdAt: Date;
  finishedAt?: Date | null;
};

export type FilePurpose = "avatar" | "business_logo" | "pitch_deck" | "verification_document" | "event_image" | "cms_image" | "cms_document";
export type FileDoc = {
  _id: ObjectId;
  ownerId: ObjectId;
  purpose: FilePurpose;
  /** Optional link to the record it belongs to (business id, verification subject, event…). */
  subjectId?: ObjectId | null;
  storageKey: string;
  name: string;
  declaredType: string;
  /** MIME type detected from the file's first bytes after upload. */
  detectedType?: string | null;
  size?: number | null;
  maxBytes: number;
  visibility: "private" | "public";
  status: "pending" | "ready" | "rejected" | "deleted";
  rejectReason?: string;
  createdAt: Date;
  completedAt?: Date | null;
  deletedAt?: Date | null;
};

export type PushTokenDoc = { _id: ObjectId; userId: ObjectId; token: string; platform: "ios" | "android" | "web"; createdAt: Date; lastSeenAt: Date };

export type DeletionRequestDoc = {
  _id: ObjectId;
  userId: ObjectId;
  requestedAt: Date;
  executeAt: Date;
  status: "scheduled" | "cancelled" | "done";
  reason?: string;
  completedAt?: Date | null;
};

export type SafeguardingCaseDoc = {
  _id: ObjectId;
  reportId: ObjectId;
  subject: string;
  subjectType: string;
  subjectId?: string;
  summary: string;
  status: "open" | "investigating" | "escalated_external" | "closed";
  assigneeId?: ObjectId | null;
  openedAt: Date;
  dueAt: Date;
  /** Set once the 24-hour SLA alert has been sent, so it is sent once. */
  breachAlertedAt?: Date | null;
  timeline: { at: Date; actorId: ObjectId | null; action: string; note?: string }[];
  closedAt?: Date | null;
};

// ───────── CMS
/** A website page. Top-level title/sections/seo are the LIVE version (when `publishedAt` is set and not archived). */
export type SitePageDoc = Base & Seeded & WorkflowFields & {
  slug: string;
  system: boolean;
  template: PageTemplate;
  title: string;
  sections: Section[];
  seo: Seo;
  publish: PublishStatus;
  archivedAt?: Date | null;
};

export type RevisionDoc = {
  _id: ObjectId;
  entityType: "page" | "news" | "story" | "policy" | "block";
  entityId: ObjectId;
  version: number;
  title: string;
  snapshot: Record<string, unknown>;
  reason: "publish" | "before_restore" | "save";
  by: ObjectId | null;
  byName: string;
  at: Date;
};

export type ContentBlockDoc = Base & { name: string; section: Section; updatedBy?: ObjectId | null };

export type NavigationDoc = { _id: "header" | "footer"; items: NavItem[]; updatedAt: Date; updatedBy: ObjectId | null };

export type MediaDoc = Base & {
  fileId: ObjectId;
  kind: "image" | "document";
  name: string;
  alt: string;
  caption?: string;
  category?: string;
  width?: number | null;
  height?: number | null;
  size: number;
  type: string;
  uploadedBy: ObjectId;
  /** Earlier file versions replaced by "Replace". */
  previousFileIds?: ObjectId[];
  deletedAt?: Date | null;
};

type ModuleBase = Base & Seeded & { order: number; publish: "Published" | "Draft"; updatedBy?: ObjectId | null };
export type FaqDoc = ModuleBase & { question: string; question_bn?: string; answer: string; answer_bn?: string; category: string };
export type TestimonialDoc = ModuleBase & {
  quote: string;
  quote_bn?: string;
  name: string;
  role?: string;
  organisation?: string;
  photoMediaId?: string | null;
  consent: { recorded: boolean; note?: string; at?: Date | null; by?: ObjectId | null };
};
export type PartnerDoc = ModuleBase & { name: string; type: string; description?: string; logoMediaId?: string | null; website?: string };
export type TeamMemberDoc = ModuleBase & { name: string; role: string; role_bn?: string; group: "leadership" | "team" | "advisory"; bio?: string; photoMediaId?: string | null };
export type ProgrammeDoc = ModuleBase & { name: string; name_bn?: string; audience: string; summary: string; summary_bn?: string; icon: string; tag?: string; ctaLabel?: string; href?: string };
export type AnnouncementDoc = Base & {
  text: string;
  text_bn?: string;
  linkLabel?: string;
  href?: string;
  tone: "brand" | "info" | "warning";
  startsAt?: Date | null;
  endsAt?: Date | null;
  publish: "Published" | "Draft";
  notifiedAt?: Date | null;
  updatedBy?: ObjectId | null;
};
export type PolicyDoc = Base & Seeded & {
  slug: string;
  title: string;
  /** Live body (Markdown). */
  body: string;
  version: number;
  effectiveDate?: string | null;
  publish: "Published" | "Draft";
  draft?: { title: string; body: string } | null;
  legalReviewed: boolean;
  updatedBy?: ObjectId | null;
};

export type WebsiteSettingsDoc = WebsiteSettings;
