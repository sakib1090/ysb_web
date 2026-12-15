import "server-only";
import type { ObjectId } from "mongodb";
import type {
  AwardCategory, Business, Club, Founder, Institution, LearningResource, Mentor, NewsItem, NotificationItem, Opportunity, Story, YsbEvent,
} from "@ysb/shared";
import type * as T from "../db/types";

/** ObjectId → API id. */
export const hex = (id: ObjectId | null | undefined) => (id ? id.toHexString() : undefined);

export function founderOut(d: T.FounderProfileDoc, businessIds: string[], opts: { showEducation?: boolean; showBusinesses?: boolean } = {}): Founder {
  return {
    id: hex(d._id)!,
    slug: d.slug,
    name: d.name,
    headline: d.headline,
    bio: d.bio,
    districtId: d.districtId,
    institution: opts.showEducation === false ? "" : d.institution,
    education: opts.showEducation === false ? "" : d.education,
    founderType: d.founderType,
    skills: d.skills,
    interests: d.interests,
    languages: d.languages,
    businessIds: opts.showBusinesses === false ? [] : businessIds,
    achievements: d.achievements,
    verification: d.verification,
    joined: d.joined,
    openToCofounder: d.openToCofounder,
    mentorshipInterests: d.mentorshipInterests,
  };
}

export function businessOut(d: T.BusinessDoc): Business {
  return {
    id: hex(d._id)!,
    slug: d.slug,
    name: d.name,
    tagline: d.tagline,
    description: d.description,
    category: d.category,
    industry: d.industry,
    model: d.model,
    stage: d.stage,
    districtId: d.districtId,
    founded: d.founded,
    founderIds: d.founderIds.map((x) => x.toHexString()),
    team: d.team,
    products: d.products,
    targetMarket: d.targetMarket,
    achievements: d.achievements,
    verification: d.verification,
    website: d.website || undefined,
    featured: d.featured,
    createdAt: d.createdAt.toISOString().slice(0, 10),
  };
}

export function mentorOut(d: T.MentorProfileDoc, completed: number): Mentor {
  return {
    id: hex(d._id)!,
    slug: d.slug,
    name: d.name,
    title: d.title,
    org: d.org,
    expertise: d.expertise,
    industries: d.industries,
    years: d.years,
    bio: d.bio,
    topics: d.topics,
    availability: d.availability,
    preferredStages: d.preferredStages,
    districtId: d.districtId,
    sessions: d.sessionsBase + completed,
    verified: d.verification === "verified",
  };
}

export function institutionOut(d: T.InstitutionDoc): Institution {
  return { id: hex(d._id)!, slug: d.slug, name: d.name, type: d.type, districtId: d.districtId, website: d.website, clubStatus: d.clubStatus, students: d.students };
}

export function clubOut(d: T.ClubDoc, activeMembers: number): Club {
  return {
    id: hex(d._id)!,
    slug: d.slug,
    name: d.name,
    institutionId: hex(d.institutionId)!,
    founded: d.founded,
    members: d.membersBase + activeMembers,
    president: d.president,
    vicePresident: d.vicePresident,
    generalSecretary: d.generalSecretary,
    facultyAdvisor: d.facultyAdvisor,
    activities: d.activities,
    marketsHeld: d.marketsHeld,
  };
}

export function eventOut(d: T.EventDoc, live: number): YsbEvent {
  return {
    id: hex(d._id)!,
    slug: d.slug,
    title: d.title,
    type: d.type,
    date: d.date,
    time: d.time,
    venue: d.venue,
    districtId: d.districtId,
    mode: d.mode,
    organizer: d.organizer,
    capacity: d.capacity,
    registered: d.registeredBase + live,
    deadline: d.deadline,
    summary: d.summary,
    agenda: d.agenda,
    speakers: d.speakers,
    eligibility: d.eligibility,
    teamRegistration: d.teamRegistration,
    feeBDT: d.feeBDT,
  };
}

export function opportunityOut(d: T.OpportunityDoc): Opportunity {
  return {
    id: hex(d._id)!, slug: d.slug, title: d.title, org: d.org, type: d.type, description: d.description, eligibility: d.eligibility,
    deadline: d.deadline, location: d.location, amountBDT: d.amountBDT, documents: d.documents, status: d.status,
  };
}

export function learningOut(d: T.LearningDoc): LearningResource {
  return { id: hex(d._id)!, slug: d.slug, title: d.title, topic: d.topic, format: d.format, minutes: d.minutes, level: d.level, summary: d.summary, lessons: d.lessons, ...(d.body ? { body: d.body } : {}) };
}

export function storyOut(d: T.StoryDoc): Story {
  return {
    id: hex(d._id)!, slug: d.slug, title: d.title, category: d.category, author: d.author, date: d.date, excerpt: d.excerpt, body: d.body,
    founderId: hex(d.founderId), businessId: hex(d.businessId), minutes: d.minutes,
  };
}

export function newsOut(d: T.NewsDoc): NewsItem {
  return { id: hex(d._id)!, slug: d.slug, title: d.title, date: d.date, category: d.category, excerpt: d.excerpt };
}

export function categoryOut(d: T.AwardCategoryDoc): AwardCategory {
  return { id: d.key, name: d.name, description: d.description, criteria: d.criteria };
}

export function notificationOut(d: T.NotificationDoc): NotificationItem {
  return { id: hex(d._id)!, title: d.title, body: d.body, time: d.createdAt.toISOString(), read: !!d.readAt, kind: d.kind, href: d.href };
}
