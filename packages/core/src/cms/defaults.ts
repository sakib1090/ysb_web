import { ObjectId, type Db } from "mongodb";
import { WEBSITE_DEFAULTS, defaultFooter, defaultHeader, defaultPages, defaultPolicies, defaultProgrammes } from "@ysb/shared";
import { C } from "../db/collections";

export { defaultFooter, defaultHeader, defaultPages, defaultPolicies, defaultProgrammes };

/**
 * Starting website content (packages/shared/src/cms-defaults.ts) written to MongoDB. Only what is missing is
 * inserted, so it is safe to run on a database that already has content.
 */
/** Insert any missing default content. Returns how many documents were created. */
export async function ensureCmsDefaults(db: Db, opts: { dryRun?: boolean } = {}) {
  let created = 0;
  const t = new Date();
  const pages = db.collection(C.sitePages);
  for (const p of defaultPages()) {
    if (await pages.findOne({ slug: p.slug, system: true })) continue;
    created++;
    if (!opts.dryRun) await pages.insertOne({ _id: new ObjectId(), slug: p.slug, system: true, template: "information", title: p.title, sections: p.sections, seo: p.seo, publish: "Published", publishedAt: t, workflow: "published", draft: null, version: 1, createdAt: t, updatedAt: t });
  }
  const navColl = db.collection<{ _id: string }>(C.navigation);
  for (const [id, items] of [["header", defaultHeader()], ["footer", defaultFooter()]] as const) {
    if (await navColl.findOne({ _id: id })) continue;
    created++;
    if (!opts.dryRun) await navColl.insertOne({ _id: id, items, updatedAt: t, updatedBy: null } as never);
  }
  const progs = db.collection(C.programmes);
  if (!(await progs.countDocuments())) {
    const rows = defaultProgrammes();
    created += rows.length;
    if (!opts.dryRun) await progs.insertMany(rows.map((r, i) => ({ _id: new ObjectId(), ...r, order: i + 1, publish: "Published", createdAt: t, updatedAt: t })));
  }
  const pol = db.collection(C.policies);
  for (const p of defaultPolicies()) {
    if (await pol.findOne({ slug: p.slug })) continue;
    created++;
    if (!opts.dryRun) await pol.insertOne({ _id: new ObjectId(), ...p, version: 1, effectiveDate: null, publish: "Published", draft: null, legalReviewed: false, createdAt: t, updatedAt: t });
  }
  const settings = db.collection<{ _id: string }>(C.settings);
  if (!(await settings.findOne({ _id: "website" }))) {
    created++;
    if (!opts.dryRun) await settings.insertOne({ _id: "website", value: WEBSITE_DEFAULTS, updatedBy: null, updatedAt: t } as never);
  }
  return created;
}
