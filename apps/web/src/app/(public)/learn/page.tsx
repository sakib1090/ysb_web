import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// Content is edited in the Admin Panel → Website content → Pages → "learn".
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("learn");

export default function Page() {
  return <CmsPage slug="learn" />;
}
