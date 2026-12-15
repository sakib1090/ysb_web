export type Division = { id: string; name: string; nameBn: string };
export type District = { id: string; name: string; nameBn: string; divisionId: string };

export type Role =
  | "student"
  | "founder"
  | "cofounder"
  | "mentor"
  | "investor"
  | "ambassador"
  | "club_admin"
  | "faculty"
  | "district_coord"
  | "division_coord"
  | "national_admin"
  // Staff roles for the Admin Panel (granted by a National Admin)
  | "website_admin"
  | "content_manager"
  | "editor"
  | "reviewer"
  | "media_manager";

export type VerificationStatus = "not_submitted" | "pending" | "under_review" | "verified" | "rejected" | "more_info";

export type Stage = "idea" | "validation" | "pre_seed" | "seed" | "early" | "growth" | "established";

export type FounderType = "Student founder" | "Solo founder" | "Co-founder" | "Women founder" | "Rural entrepreneur" | "Social entrepreneur";

export type Founder = {
  id: string;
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
  businessIds: string[];
  achievements: string[];
  verification: VerificationStatus;
  joined: string; // ISO date
  openToCofounder?: boolean;
  mentorshipInterests?: string[];
};

export type Business = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  industry: string;
  model: "B2B" | "B2C" | "B2B2C" | "Marketplace" | "Social enterprise" | "D2C";
  stage: Stage;
  districtId: string;
  founded: number;
  founderIds: string[];
  team: { name: string; role: string }[];
  products: string[];
  targetMarket: string;
  achievements: string[];
  verification: VerificationStatus;
  website?: string;
  featured?: boolean;
  createdAt: string;
  ownerId?: string; // set for demo-user-created businesses
};

export type Mentor = {
  id: string;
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
  sessions: number;
  verified: boolean;
};

export type InstitutionType = "University" | "College" | "School" | "Polytechnic";

export type Institution = {
  id: string;
  slug: string;
  name: string;
  type: InstitutionType;
  districtId: string;
  website: string;
  clubStatus: "active" | "pending" | "none";
  students: number;
};

export type Club = {
  id: string;
  slug: string;
  name: string;
  institutionId: string;
  founded: number;
  members: number;
  president: string;
  vicePresident: string;
  generalSecretary: string;
  facultyAdvisor: string;
  activities: string[];
  marketsHeld: number;
};

export type EventType =
  | "National Youth Startup Summit"
  | "Founder Meet & Connect"
  | "Startup Meetup"
  | "Campus Startup Day"
  | "Startup Market"
  | "Business Expo"
  | "Pitch Competition"
  | "Investor Connect"
  | "CEO Roundtable"
  | "Women Founder Meetup"
  | "Entrepreneurship Workshop"
  | "Bootcamp"
  | "Innovation Festival"
  | "Online Webinar";

export type YsbEvent = {
  id: string;
  slug: string;
  title: string;
  type: EventType;
  date: string; // ISO
  time: string;
  venue: string;
  districtId: string;
  mode: "In person" | "Online" | "Hybrid";
  organizer: string;
  capacity: number;
  registered: number;
  deadline: string;
  summary: string;
  agenda: { time: string; title: string }[];
  speakers: { name: string; role: string }[];
  eligibility: string;
  teamRegistration?: boolean;
  feeBDT: number;
};

export type OpportunityType =
  | "Competition"
  | "Grant"
  | "Accelerator"
  | "Incubation"
  | "Internship"
  | "Job"
  | "Fellowship"
  | "Scholarship"
  | "Mentorship program"
  | "Training"
  | "Partnership"
  | "Pitch event"
  | "Government program";

export type Opportunity = {
  id: string;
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
};

export type LearningResource = {
  id: string;
  slug: string;
  title: string;
  topic: string;
  format: "Article" | "Guide" | "Video" | "Workshop" | "Template" | "Course";
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  summary: string;
  lessons?: number;
  /** Full text when published through the CMS. */
  body?: string;
};

export type Story = {
  id: string;
  slug: string;
  title: string;
  category: string;
  author: string;
  date: string;
  excerpt: string;
  body: string[];
  founderId?: string;
  businessId?: string;
  minutes: number;
};

export type NewsItem = { id: string; slug: string; title: string; date: string; category: string; excerpt: string };

export type AwardCategory = { id: string; name: string; description: string; criteria: string[] };

export type Nomination = {
  id: string;
  categoryId: string;
  businessId: string;
  founderId: string;
  status: "Submitted" | "Eligibility check" | "Under review" | "Shortlisted" | "Finalist" | "Winner" | "Not selected";
  submitted: string;
  jury?: string[];
  scores?: Record<string, number>;
};

export type Persona = {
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
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  kind: "connection" | "verification" | "event" | "mentorship" | "award" | "opportunity" | "campus" | "announcement";
  href?: string;
};
