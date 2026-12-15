/**
 * Server-side permission model. Roles are bundles of permission keys; a user may hold several roles.
 * The admin "Permission matrix" screen shows the human-readable subset of this table.
 * NEVER trust role information sent by a client — always resolve it from the database session.
 */
import { STAFF_ROLES, type Role } from "@ysb/shared";

export const PERMISSIONS = {
  "directory.view": "View public directory",
  "profile.manage_own": "Manage own profile",
  "business.create": "Create businesses",
  "mentorship.request": "Request mentorship",
  "mentorship.respond": "Respond to mentorship requests",
  "investor.discover": "Discover verified ventures",
  "club.manage_members": "Manage club members",
  "club.market.manage": "Manage Startup Market",
  "club.reports.write": "Write club activity reports",
  "campus.review_reports": "Review campus reports",
  "verification.decide": "Verify users & businesses",
  "events.manage": "Manage events",
  "events.attendance": "Record event attendance",
  "awards.manage": "Manage awards & jury",
  "jury.evaluate": "Submit jury evaluations",
  "content.view": "See website content in the Admin Panel",
  "content.edit": "Create and edit content drafts",
  "content.review": "Approve or return submitted content",
  "content.publish": "Publish, schedule, unpublish and archive content",
  "media.upload": "Upload media and edit own files",
  "media.manage": "Edit, replace and delete any media",
  "settings.website": "Change website branding, header, footer, SEO and maintenance",
  "analytics.view": "View analytics",
  "roles.manage": "Manage roles",
  "users.manage": "Suspend or reactivate users",
  "moderation.manage": "Handle moderation reports",
  "campus.applications.review": "Review campus club applications",
  "settings.manage": "Change platform settings",
  "audit.view": "View audit log",
  "reports.export": "Export organisational reports",
} as const;

export type Permission = keyof typeof PERMISSIONS;

const member: Permission[] = ["directory.view", "profile.manage_own"];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  student: [...member, "mentorship.request"],
  founder: [...member, "business.create", "mentorship.request"],
  cofounder: [...member, "business.create", "mentorship.request"],
  mentor: [...member, "mentorship.respond"],
  investor: [...member, "investor.discover"],
  ambassador: [...member, "mentorship.request", "club.manage_members", "club.reports.write"],
  club_admin: [...member, "mentorship.request", "club.manage_members", "club.market.manage", "club.reports.write", "events.manage"],
  faculty: [...member, "club.manage_members", "club.market.manage", "club.reports.write"],
  district_coord: [...member, "campus.review_reports", "events.manage", "analytics.view"],
  division_coord: [...member, "campus.review_reports", "events.manage", "analytics.view"],
  national_admin: Object.keys(PERMISSIONS) as Permission[],
  website_admin: ["content.view", "content.edit", "content.review", "content.publish", "media.upload", "media.manage", "settings.website", "analytics.view"],
  content_manager: ["content.view", "content.edit", "content.review", "content.publish", "media.upload", "media.manage"],
  editor: ["content.view", "content.edit", "media.upload"],
  reviewer: ["content.view", "content.review"],
  media_manager: ["content.view", "media.upload", "media.manage"],
};

export function permissionsFor(roles: readonly Role[]): Set<Permission> {
  return new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r] ?? []));
}

export function can(roles: readonly Role[], p: Permission) {
  return permissionsFor(roles).has(p);
}

/** Roles a person under 18 may not hold (safeguarding rule from docs/SECURITY.md). */
export const ADULT_ONLY_ROLES: Role[] = ["mentor", "investor", "faculty", "district_coord", "division_coord", ...STAFF_ROLES];
/** Roles that can only be granted by an administrator (never self-selected at onboarding). */
export const ADMIN_GRANTED_ROLES: Role[] = ["club_admin", "faculty", "district_coord", "division_coord", ...STAFF_ROLES];

/**
 * Permissions that only administrators hold (no member, club or coordinator role has them). A session using
 * any of these needs a recent two-factor check (see services/mfa.ts). `jury.evaluate` is excluded: jurors
 * are scored participants, not administrators.
 */
export const ADMIN_PERMISSIONS: Permission[] = (Object.keys(PERMISSIONS) as Permission[]).filter(
  (p) => p !== "jury.evaluate" && !(Object.keys(ROLE_PERMISSIONS) as Role[]).some((r) => !STAFF_ROLES.includes(r) && ROLE_PERMISSIONS[r].includes(p)),
);

/** Whether a member may sign in to the Admin Panel at all. */
export const isStaff = (roles: readonly Role[]) => roles.some((r) => STAFF_ROLES.includes(r));
