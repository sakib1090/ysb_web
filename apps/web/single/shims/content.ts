/** Offline demo build: there is no CMS database. Built-in pages use the starting content (see shims/cms.ts). */
export type { MediaRef, PageModules, PublicArticle } from "../../../../packages/core/src/services/content";
export const getPublicArticle = async (..._a: unknown[]) => null;
export const getPublicPolicy = async (..._a: unknown[]) => undefined;
export const getPreview = async (..._a: unknown[]) => null;
export const sitemapEntries = async () => [];
