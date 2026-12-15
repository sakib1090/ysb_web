import { notFound } from "next/navigation";
import { emptyCatalog } from "@ysb/shared";
import { catalog } from "@/lib/data";
import { cmsPage } from "@/lib/cms";
import { Sections } from "./sections";

/** A website page built from its CMS sections (built-in page by slug, or a custom page under /p/). */
export async function CmsPage({ slug, system = true }: { slug: string; system?: boolean }) {
  // If the database is unreachable the page still renders its text; live sections (directories, counts) stay empty.
  const [data, cat] = await Promise.all([cmsPage(slug, system), catalog().catch((e) => (console.error("[cms] catalog unavailable", e), emptyCatalog()))]);
  if (!data) notFound();
  return <Sections page={data.page} modules={data.modules} catalog={cat} />;
}
