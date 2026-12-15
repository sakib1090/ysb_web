import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { CampusApplicationForm } from "@/components/site/forms";

export const metadata: Metadata = { title: "Start a campus club" };
export default function Page() {
  return (
    <>
      <PageHero eyebrow="Campus Network" title="Apply to start a YSB campus club" body="Takes about 10 minutes. Workflow: Submitted → Under Review → Approved / Rejected / More Information Required." crumbs={[{ label: "Campus Network", href: "/campus" }, { label: "Apply" }]} />
      <section className="container-page max-w-3xl py-10"><CampusApplicationForm /></section>
    </>
  );
}
