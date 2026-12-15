"use client";
import { Suspense } from "react";
import { AdminAudit } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminAudit />
    </Suspense>
  );
}
