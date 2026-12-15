"use client";
import { Suspense } from "react";
import { AdminAwards } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminAwards />
    </Suspense>
  );
}
