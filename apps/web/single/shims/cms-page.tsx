/** Offline demo build: CmsPage without async server rendering (the starting content is available synchronously). */
import { use, useMemo } from "react";
import { catalog } from "@/lib/data";
import { cmsPage } from "@/lib/cms";
import { Sections } from "@/components/cms/sections";
import NotFound from "@/app/not-found";

export function CmsPage({ slug, system = true }: { slug: string; system?: boolean }) {
  const p = useMemo(() => Promise.all([cmsPage(slug, system), catalog()]), [slug, system]);
  const [data, cat] = use(p);
  if (!data) return <NotFound />;
  return <Sections page={data.page} modules={data.modules} catalog={cat} />;
}
