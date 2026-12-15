/**
 * The public catalog: every directory record a visitor may see, in the shapes from ./types.
 * Web: served by GET /api/v1/catalog from MongoDB. Offline demo build: built from ./data.
 */
import type {
  AwardCategory, Business, Club, Founder, Institution, LearningResource, Mentor, NewsItem, Opportunity, Story, YsbEvent,
} from "./types";
import * as demo from "./data";

export type AwardEdition = { year: number; name: string; status: string; timeline: { label: string; date: string; done: boolean }[] };
export type HallOfFameEntry = { year: number; category: string; founderId: string; businessId: string };
export type ImpactStat = { label: string; value: string };

export type Catalog = {
  founders: Founder[];
  businesses: Business[];
  mentors: Mentor[];
  institutions: Institution[];
  clubs: Club[];
  events: YsbEvent[];
  opportunities: Opportunity[];
  learning: LearningResource[];
  stories: Story[];
  news: NewsItem[];
  awardEdition: AwardEdition;
  awardCategories: AwardCategory[];
  hallOfFame: HallOfFameEntry[];
  impact: ImpactStat[];
  categories: string[];
  generatedAt: string;
};

export const emptyCatalog = (): Catalog => ({
  founders: [], businesses: [], mentors: [], institutions: [], clubs: [], events: [], opportunities: [], learning: [], stories: [], news: [],
  awardEdition: { year: new Date().getFullYear() + 1, name: "", status: "", timeline: [] },
  awardCategories: [], hallOfFame: [], impact: [], categories: demo.categories, generatedAt: new Date(0).toISOString(),
});

/** Demo catalog — used ONLY by the offline single-file build and the database seed script. */
export const demoCatalog = (): Catalog => ({
  founders: demo.founders,
  businesses: demo.businesses,
  mentors: demo.mentors,
  institutions: demo.institutions,
  clubs: demo.clubs,
  events: demo.events,
  opportunities: demo.opportunities,
  learning: demo.learning,
  stories: demo.stories,
  news: demo.news,
  awardEdition: demo.awardEdition,
  awardCategories: demo.awardCategories,
  hallOfFame: demo.hallOfFame,
  impact: demo.demoImpact,
  categories: demo.categories,
  generatedAt: new Date(0).toISOString(),
});
