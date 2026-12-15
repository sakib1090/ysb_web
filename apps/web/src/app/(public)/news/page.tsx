import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// Content is edited in the Admin Panel → Website content → Pages → "news".
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("news");

export default function Page() {
  return <CmsPage slug="news" />;
}
