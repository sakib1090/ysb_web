import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// Content is edited in the Admin Panel → Website content → Pages → "stories".
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("stories");

export default function Page() {
  return <CmsPage slug="stories" />;
}
