import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// Content is edited in the Admin Panel → Website content → Pages → "startups".
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("startups");

export default function Page() {
  return <CmsPage slug="startups" />;
}
