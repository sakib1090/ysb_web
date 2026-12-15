import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { NominationForm } from "@/components/site/forms";

export const metadata: Metadata = { title: "Submit a nomination" };
export default function Page() {
  return (
    <>
      <PageHero eyebrow="Awards 2027" title="Submit a nomination" body="Self-nominate your venture. Each nomination goes through eligibility check, verification and jury evaluation." crumbs={[{ label: "Awards", href: "/awards" }, { label: "Nominate" }]} />
      <section className="container-page max-w-3xl py-10"><NominationForm /></section>
    </>
  );
}
