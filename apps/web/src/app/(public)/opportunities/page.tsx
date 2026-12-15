import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// Content is edited in the Admin Panel → Website content → Pages → "opportunities".
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("opportunities");

export default function Page() {
  return <CmsPage slug="opportunities" />;
}
