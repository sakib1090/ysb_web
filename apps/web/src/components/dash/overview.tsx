"use client";
import { useDemo } from "@/lib/store";
import { FounderOverview } from "./founder";
import { StudentOverview, MentorOverview, InvestorOverview, ClubOverview, RegionOverview } from "./roles";
import { StaffOverview } from "./staff";

export function RoleOverview() {
  const role = useDemo((s) => s.activeRole);
  switch (role) {
    case "founder":
    case "cofounder":
      return <FounderOverview />;
    case "student":
      return <StudentOverview />;
    case "mentor":
      return <MentorOverview />;
    case "investor":
      return <InvestorOverview />;
    case "club_admin":
    case "faculty":
    case "ambassador":
      return <ClubOverview />;
    case "district_coord":
    case "division_coord":
      return <RegionOverview />;
    case "national_admin":
    case "website_admin":
    case "content_manager":
    case "editor":
    case "reviewer":
    case "media_manager":
      return <StaffOverview />;
    default:
      return null;
  }
}

/** Pages whose content depends on the active role. */
export function RoleMentorship() {
  const role = useDemo((s) => s.activeRole);
  return role === "mentor" ? <MentorRequestsLazy /> : <MenteeLazy />;
}
import { MenteeMentorship } from "./founder";
import { MentorRequestsPage } from "./roles";
const MenteeLazy = MenteeMentorship;
const MentorRequestsLazy = MentorRequestsPage;
