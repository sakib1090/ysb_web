"use client";
import { Suspense } from "react";
import { AdminReports } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminReports />
    </Suspense>
  );
}
