import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { AnnouncementBar, MaintenanceGate } from "@/components/cms/chrome";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {(process.env.NEXT_PUBLIC_DEMO_MODE === "true" || process.env.NEXT_PUBLIC_YSB_OFFLINE === "true") && (
        <div className="bg-brand-800 text-center text-[12px] text-white/85">
          <p className="container-page py-1.5">
            {process.env.NEXT_PUBLIC_YSB_OFFLINE === "true" ? "Interactive prototype" : "Demo environment"} · All people, businesses and figures are <span className="font-medium text-white">fictional demo data</span> · {process.env.NEXT_PUBLIC_YSB_OFFLINE === "true" ? "Actions are saved only in this browser" : "Seeded for testing"}
          </p>
        </div>
      )}
      <AnnouncementBar />
      <MaintenanceGate>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </MaintenanceGate>
    </>
  );
}
