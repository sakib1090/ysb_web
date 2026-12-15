"use client";
import { Suspense } from "react";
import { AdminJury } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminJury />
    </Suspense>
  );
}
