import { CmsPage } from "@/components/cms/page";
import { cmsMetadata } from "@/lib/cms";

// The home page is edited in the Admin Panel → Website content → Pages → Home.
export const dynamic = "force-dynamic";
export const generateMetadata = () => cmsMetadata("home");

export default function Home() {
  return <CmsPage slug="home" />;
}
