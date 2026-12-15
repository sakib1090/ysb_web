import "server-only";
import type { Collection, Db } from "mongodb";
import { getDb } from "./client";
import type * as T from "./types";

/** Collection names — documented in docs/DATABASE.md. */
export const C = {
  users: "users",
  sessions: "sessions",
  authTokens: "auth_tokens",
  founders: "founder_profiles",
  businesses: "businesses",
  mentors: "mentor_profiles",
  institutions: "institutions",
  clubs: "campus_clubs",
  clubMembers: "club_members",
  marketStalls: "market_stalls",
  activityReports: "activity_reports",
  campusApplications: "campus_applications",
  committeeChanges: "committee_change_requests",
  ideas: "startup_ideas",
  events: "events",
  eventRegistrations: "event_registrations",
  opportunities: "opportunities",
  opportunityTracks: "opportunity_tracking",
  learning: "learning_resources",
  courseProgress: "course_progress",
  stories: "stories",
  news: "news_articles",
  pages: "cms_pages",
  awardEditions: "award_editions",
  awardCategories: "award_categories",
  nominations: "award_nominations",
  juryMembers: "jury_members",
  juryAssignments: "jury_assignments",
  hallOfFame: "award_winners",
  mentorship: "mentorship_requests",
  connections: "connections",
  follows: "follows",
  savedProfiles: "saved_profiles",
  collaborations: "collaboration_requests",
  introRequests: "intro_requests",
  reports: "user_reports",
  notifications: "notifications",
  audit: "audit_logs",
  settings: "platform_settings",
  verificationDecisions: "verification_decisions",
  profileViews: "profile_views",
  rateLimits: "rate_limits",
  contactMessages: "contact_messages",
  newsletter: "newsletter_subscribers",
  migrations: "migrations",
  jobs: "jobs",
  files: "files",
  pushTokens: "push_tokens",
  deletionRequests: "deletion_requests",
  safeguardingCases: "safeguarding_cases",
  sitePages: "site_pages",
  revisions: "revisions",
  blocks: "content_blocks",
  navigation: "site_navigation",
  media: "media",
  faqs: "faqs",
  testimonials: "testimonials",
  partners: "partners",
  team: "team_members",
  programmes: "programmes",
  announcements: "announcements",
  policies: "policies",
} as const;

type DocMap = {
  users: T.UserDoc;
  sessions: T.SessionDoc;
  authTokens: T.AuthTokenDoc;
  founders: T.FounderProfileDoc;
  businesses: T.BusinessDoc;
  mentors: T.MentorProfileDoc;
  institutions: T.InstitutionDoc;
  clubs: T.ClubDoc;
  clubMembers: T.ClubMemberDoc;
  marketStalls: T.MarketStallDoc;
  activityReports: T.ActivityReportDoc;
  campusApplications: T.CampusApplicationDoc;
  committeeChanges: T.CommitteeChangeDoc;
  ideas: T.IdeaDoc;
  events: T.EventDoc;
  eventRegistrations: T.EventRegistrationDoc;
  opportunities: T.OpportunityDoc;
  opportunityTracks: T.OpportunityTrackDoc;
  learning: T.LearningDoc;
  courseProgress: T.CourseProgressDoc;
  stories: T.StoryDoc;
  news: T.NewsDoc;
  pages: T.PageDoc;
  awardEditions: T.AwardEditionDoc;
  awardCategories: T.AwardCategoryDoc;
  nominations: T.NominationDoc;
  juryMembers: T.JuryMemberDoc;
  juryAssignments: T.JuryAssignmentDoc;
  hallOfFame: T.HallOfFameDoc;
  mentorship: T.MentorshipRequestDoc;
  connections: T.ConnectionDoc;
  follows: T.FollowDoc;
  savedProfiles: T.SavedProfileDoc;
  collaborations: T.CollaborationRequestDoc;
  introRequests: T.IntroRequestDoc;
  reports: T.UserReportDoc;
  notifications: T.NotificationDoc;
  audit: T.AuditDoc;
  settings: T.SettingDoc;
  verificationDecisions: T.VerificationDecisionDoc;
  profileViews: T.ProfileViewDoc;
  rateLimits: T.RateLimitDoc;
  contactMessages: T.ContactMessageDoc;
  newsletter: T.NewsletterDoc;
  migrations: T.MigrationDoc;
  jobs: T.JobDoc;
  files: T.FileDoc;
  pushTokens: T.PushTokenDoc;
  deletionRequests: T.DeletionRequestDoc;
  safeguardingCases: T.SafeguardingCaseDoc;
  sitePages: T.SitePageDoc;
  revisions: T.RevisionDoc;
  blocks: T.ContentBlockDoc;
  navigation: T.NavigationDoc;
  media: T.MediaDoc;
  faqs: T.FaqDoc;
  testimonials: T.TestimonialDoc;
  partners: T.PartnerDoc;
  team: T.TeamMemberDoc;
  programmes: T.ProgrammeDoc;
  announcements: T.AnnouncementDoc;
  policies: T.PolicyDoc;
};

export type Collections = { [K in keyof DocMap]: Collection<DocMap[K]> };

export function collectionsOf(db: Db): Collections {
  return Object.fromEntries(Object.entries(C).map(([k, name]) => [k, db.collection(name)])) as unknown as Collections;
}

/** Typed access to every collection: `const { users } = await cols();` */
export async function cols(): Promise<Collections> {
  return collectionsOf(await getDb());
}
