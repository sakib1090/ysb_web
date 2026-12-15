"use client";
import { Suspense } from "react";
import { AdminOverview } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminOverview />
    </Suspense>
  );
}
