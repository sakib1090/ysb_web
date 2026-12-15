import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

/** Custom pages created in the Admin Panel (Website content → Pages → Create a page). */
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  return cmsMetadata((await params).slug, false);
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <CmsPage slug={(await params).slug} system={false} />;
}
