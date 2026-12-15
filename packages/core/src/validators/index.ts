/**
 * Request validation. Every schema is `.strict()` so unknown keys are rejected (mass-assignment protection):
 * a client can never set fields such as `verification`, `roles`, `featured` or `status` it is not allowed to change.
 * Rules mirror the existing form validation in the UI.
 */
import { z } from "zod";
import { districts } from "@ysb/shared";

const districtIds = new Set(districts.map((d) => d.id));
const clean = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""));
const text = (min: number, max: number, msg?: string) => clean(max).pipe(z.string().min(min, msg ?? `Must be at least ${min} characters`));
const list = (maxItems: number, maxLen = 60) => z.array(clean(maxLen).pipe(z.string().min(1))).max(maxItems);

export const district = z.string().refine((d) => districtIds.has(d), "Select a valid district");
export const email = z.string().trim().toLowerCase().max(254).email("Enter a valid email address");
export const password = z.string().min(8, "Use at least 8 characters").max(200);
export const role = z.enum(["student", "founder", "cofounder", "mentor", "investor", "ambassador", "club_admin", "faculty", "district_coord", "division_coord", "national_admin", "website_admin", "content_manager", "editor", "reviewer", "media_manager"]);
export const stage = z.enum(["idea", "validation", "pre_seed", "seed", "early", "growth", "established"]);
export const verificationStatus = z.enum(["not_submitted", "pending", "under_review", "verified", "rejected", "more_info"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// ── Auth
export const registerSchema = z
  .object({
    name: text(2, 120, "Enter your full name"),
    email,
    password,
    dateOfBirth: isoDate,
    guardianEmail: z.string().trim().toLowerCase().max(254).optional().or(z.literal("")),
    acceptTerms: z.literal(true, { message: "Please accept the terms" }),
  })
  .strict();
export const loginSchema = z.object({ email, password: z.string().min(1).max(200) }).strict();
export const demoLoginSchema = z.object({ email }).strict();
export const forgotSchema = z.object({ email }).strict();
export const resetSchema = z.object({ token: z.string().min(20).max(200), password }).strict();
export const tokenSchema = z.object({ token: z.string().min(20).max(200) }).strict();
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(200), newPassword: password }).strict();

export const onboardingSchema = z
  .object({
    roles: z.array(role).min(1, "Choose at least one role").max(6),
    districtId: district.optional(),
    institution: clean(160).optional(),
    headline: clean(160).optional(),
    interests: list(12).optional(),
  })
  .strict();

// ── Me
export const preferencesSchema = z
  .object({
    lang: z.enum(["en", "bn"]).optional(),
    activeRole: role.optional(),
    notifPrefs: z.record(z.enum(["connection", "event", "mentorship", "award", "opportunity", "announcement", "email"]), z.boolean()).optional(),
    privacy: z
      .object({
        profile: z.enum(["public", "members", "private"]).optional(),
        contact: z.boolean().optional(),
        education: z.boolean().optional(),
        businesses: z.boolean().optional(),
        connections: z.enum(["everyone", "verified", "none"]).optional(),
      })
      .strict()
      .optional(),
    pushSearch: clean(80).pipe(z.string().min(1)).optional(),
    clearSearches: z.literal(true).optional(),
  })
  .strict();

export const profileSchema = z
  .object({
    headline: text(5, 160, "Add a headline (5+ characters)"),
    bio: text(20, 600, "Bio should be at least 20 characters"),
    districtId: district,
    institution: clean(160),
    education: clean(160),
    skills: list(20),
    interests: list(20),
    languages: list(10),
  })
  .partial()
  .strict();

// ── Businesses
const website = z
  .string()
  .trim()
  .max(200)
  .refine((w) => !w || /^[\w.-]+\.[a-z]{2,}/i.test(w.replace(/^https?:\/\//, "")), "Enter a valid domain")
  .optional();
const businessModel = z.enum(["B2B", "B2C", "B2B2C", "Marketplace", "Social enterprise", "D2C"]);
const businessFields = {
  name: text(2, 120, "Business name is required"),
  tagline: text(5, 160, "Add a one-line description"),
  description: text(30, 3000, "Describe the business (30+ characters)"),
  category: z.string().min(1, "Choose a category").max(80),
  stage,
  model: businessModel,
  districtId: district,
  founded: z.number().int().min(1990, "Enter a year between 1990 and the current year").max(new Date().getFullYear(), "Enter a year between 1990 and the current year"),
  website,
  products: list(20, 80),
  targetMarket: clean(300).optional(),
};
export const businessCreateSchema = z.object(businessFields).strict();
export const businessUpdateSchema = z.object({ ...businessFields, industry: clean(80).optional() }).partial().strict();
export const teamMemberSchema = z.object({ name: text(2, 80, "Enter a name"), role: text(2, 80, "Enter a role") }).strict();

// ── Networking
export const connectSchema = z.object({ note: clean(500).optional() }).strict();
export const respondSchema = z.object({ accept: z.boolean() }).strict();
export const collaborationSchema = z
  .object({ toFounderId: z.string().length(24), kind: z.enum(["Co-founder search", "Partnership", "Supplier / buyer", "Knowledge exchange", "Event collaboration"]), message: text(20, 1500, "Please write at least 20 characters so they have context.") })
  .strict();
export const reportSchema = z
  .object({
    subject: text(2, 200),
    subjectType: z.enum(["founder", "business", "mentor", "event", "story", "other"]).default("other"),
    subjectId: z.string().max(64).optional(),
    reason: z.enum(["Inappropriate content", "Impersonation or fake profile", "Harassment or unwanted contact", "Safeguarding concern (minor involved)", "Spam or scam", "Other"]),
    detail: clean(1500).optional(),
  })
  .strict();
export const introSchema = z.object({ businessId: z.string().length(24), note: text(20, 1000, "20+ characters") }).strict();

// ── Events
export const eventRegisterSchema = z.object({ team: clean(120).optional(), consent: z.literal(true, { message: "Please accept the code of conduct" }) }).strict();
export const eventCreateSchema = z
  .object({
    title: text(5, 160, "Title must be at least 5 characters"),
    type: z.string().min(3).max(60),
    date: isoDate,
    capacity: z.number().int().min(1).max(100000),
    time: clean(80).optional(),
    venue: clean(200).optional(),
    districtId: district.optional(),
    mode: z.enum(["In person", "Online", "Hybrid"]).optional(),
    deadline: isoDate.optional(),
    summary: clean(2000).optional(),
    eligibility: clean(500).optional(),
    feeBDT: z.number().int().min(0).max(1_000_000).optional(),
    teamRegistration: z.boolean().optional(),
    status: z.enum(["Draft", "Published"]).default("Draft"),
  })
  .strict();
export const eventUpdateSchema = eventCreateSchema.partial().extend({ status: z.enum(["Draft", "Published", "Unpublished"]).optional() }).strict();
export const attendanceSchema = z.object({ registrationId: z.string().length(24).optional(), ticketCode: z.string().max(40).optional(), userId: z.string().length(24).optional() }).strict();

// ── Mentorship
export const mentorshipRequestSchema = z.object({ mentorId: z.string().length(24), topic: text(2, 120), message: text(30, 2000, "Add a bit more context (30+ characters).") }).strict();
export const mentorshipUpdateSchema = z.object({ status: z.enum(["Accepted", "Declined", "Scheduled", "Completed", "Withdrawn"]), slot: clean(80).optional() }).strict();
export const mentorshipFeedbackSchema = z.object({ rating: z.number().int().min(1).max(5).optional(), comment: clean(1000).optional() }).strict();
export const mentorProfileSchema = z
  .object({ availability: z.enum(["open", "limited", "paused"]), expertise: list(15), topics: list(15, 80), preferredStages: z.array(stage).max(7) })
  .partial()
  .strict();

// ── Opportunities, learning, ideas
export const oppApplySchema = z.object({ status: text(2, 60) }).strict();
export const lessonSchema = z.object({ lesson: z.number().int().min(1).max(200), done: z.boolean() }).strict();
export const ideaSchema = z.object({ title: text(3, 120, "Add a title"), problem: text(15, 1000, "Describe the problem (15+ characters)."), stage: z.enum(["Idea", "Validating", "Building"]) }).strict();

// ── Awards
export const nominationSchema = z
  .object({ categoryId: z.string().min(3).max(80), businessId: z.string().length(24), statement: text(50, 3000, "Write at least 50 characters"), coi: z.literal(true, { message: "Please declare conflicts of interest" }) })
  .strict();
export const nominationStatusSchema = z.object({ status: z.enum(["Submitted", "Eligibility check", "Under review", "Shortlisted", "Finalist", "Winner", "Not selected"]) }).strict();
export const juryAssignSchema = z.object({ juryId: z.string().length(24), nominationId: z.string().length(24) }).strict();
export const evaluationSchema = z.object({ scores: z.record(clean(60), z.number().int().min(0).max(10)), comment: clean(2000).optional(), coiConfirmed: z.literal(true) }).strict();
export const evaluationCorrectionSchema = z.object({ scores: z.record(clean(60), z.number().int().min(0).max(10)), reason: text(10, 1000) }).strict();

// ── Campus
export const campusApplicationSchema = z
  .object({
    institution: text(3, 160, "Enter the institution name"),
    type: z.enum(["University", "College", "Polytechnic", "School"]),
    districtId: district,
    clubName: text(3, 120, "Enter a club name"),
    organiser: text(2, 160, "Enter the organiser"),
    advisor: text(2, 160, "Enter the faculty advisor"),
    motivation: text(20, 2000, "Tell us why (20+ characters)"),
    activities: clean(2000).optional(),
    safeguardingLead: clean(160).optional(),
    safeguardingConfirmed: z.boolean().optional(),
    institutionalApproval: z.boolean().optional(),
    minorsInvolved: z.boolean(),
  })
  .strict()
  .refine((a) => !(a.type === "School" || a.minorsInvolved) || (a.institutionalApproval && (a.safeguardingConfirmed || (a.safeguardingLead?.length ?? 0) >= 2)), {
    message: "School clubs need institutional approval and a named safeguarding lead",
    path: ["safeguardingConfirmed"],
  });
export const campusDecisionSchema = z.object({ status: z.enum(["Submitted", "Under review", "Approved", "Rejected", "More information required"]), note: clean(1000).optional() }).strict();
export const clubMemberCreateSchema = z.object({ name: text(2, 120), dept: text(1, 80), year: z.enum(["1st", "2nd", "3rd", "4th", "Masters", "Graduated"]), status: z.enum(["Active", "Pending"]).default("Active") }).strict();
export const clubMemberUpdateSchema = z.object({ status: z.enum(["Active", "Pending", "Alumni"]) }).strict();
export const marketApplySchema = z.object({ venture: text(1, 120), product: text(1, 200) }).strict();
export const marketUpdateSchema = z.object({ status: z.enum(["Approved", "Rejected"]).optional(), sales: z.number().min(0).max(100_000_000).optional() }).strict();
export const activityReportSchema = z.object({ title: text(3, 160), period: text(3, 40), highlights: clean(5000).optional() }).strict();
export const activityReportUpdateSchema = z.object({ status: z.enum(["Submitted", "Reviewed"]) }).strict();
export const committeeChangeSchema = z.object({ note: clean(1000).optional() }).strict();

// ── Admin
export const verificationDecisionSchema = z.object({ status: z.enum(["verified", "rejected", "more_info", "under_review"]), note: clean(1000).optional() }).strict();
export const userStatusSchema = z.object({ status: z.enum(["Active", "Suspended"]), reason: clean(500).optional() }).strict();
export const userRolesSchema = z.object({ roles: z.array(role).min(1).max(16) }).strict();
export const moderationSchema = z.object({ action: z.enum(["dismiss", "remove"]), note: clean(500).optional() }).strict();
export const contentKind = z.enum(["stories", "news", "learning", "pages"]);
export const contentStatusSchema = z.object({ status: z.enum(["Published", "Draft", "Unpublished"]) }).strict();
export const contentUpsertSchema = z
  .object({
    kind: contentKind,
    title: text(2, 200, "Add a title"),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]*$/, "Use lower-case letters, numbers and hyphens").max(120).optional(),
    body: clean(50000).optional(),
    seoTitle: clean(200).optional(),
    seoDescription: clean(400).optional(),
    scheduledFor: z.string().max(40).optional(),
    status: z.enum(["Published", "Draft"]),
  })
  .strict();
export const settingsSchema = z
  .object({ publicReg: z.boolean(), schools: z.boolean(), investorVis: z.boolean(), messaging: z.boolean(), emailNotif: z.boolean(), twoFA: z.boolean() })
  .partial()
  .strict();

export type BusinessCreate = z.infer<typeof businessCreateSchema>;

// ── Public forms
export const contactSchema = z.object({ name: text(2, 120, "Name is required"), email, topic: z.enum(["Partnership", "Campus club", "Media", "Member support", "Safeguarding concern", "Other"]), message: text(20, 5000, "Message is required (min 20 characters)") }).strict();
export const newsletterSchema = z.object({ email }).strict();

// ── Phase 1: files, push, account deletion, two-factor, safeguarding
const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Invalid id");
export const fileCreateSchema = z
  .object({
    purpose: z.enum(["avatar", "business_logo", "pitch_deck", "verification_document", "event_image", "cms_image", "cms_document"]),
    name: z.string().trim().min(1).max(200),
    type: z.string().trim().toLowerCase().max(120),
    size: z.number().int().positive().max(100 * 1024 * 1024),
    subjectId: objectId.optional(),
  })
  .strict();
export const pushTokenSchema = z.object({ token: z.string().trim().max(200), platform: z.enum(["ios", "android", "web"]) }).strict();
export const pushTokenDeleteSchema = z.object({ token: z.string().trim().max(200) }).strict();
export const deletionRequestSchema = z.object({ password: z.string().max(200).optional(), reason: clean(500).optional(), confirm: z.literal("DELETE", { message: "Type DELETE to confirm" }) }).strict();
export const totpSetupSchema = z.object({ password: z.string().max(200).optional() }).strict();
export const totpCodeSchema = z.object({ code: z.string().trim().regex(/^(\d{6}|[a-z0-9]{5}-[a-z0-9]{5})$/i, "Enter the 6-digit code or a recovery code") }).strict();
export const totpDisableSchema = z.object({ code: z.string().trim().regex(/^(\d{6}|[a-z0-9]{5}-[a-z0-9]{5})$/i, "Enter the 6-digit code or a recovery code"), password: z.string().min(1).max(200) }).strict();
export const safeguardingUpdateSchema = z
  .object({
    status: z.enum(["open", "investigating", "escalated_external", "closed"]).optional(),
    assignToMe: z.boolean().optional(),
    note: clean(2000).optional(),
  })
  .strict()
  .refine((v) => v.status || v.assignToMe || v.note, "Nothing to update");
