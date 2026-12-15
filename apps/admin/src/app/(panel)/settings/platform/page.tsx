"use client";
import { Suspense } from "react";
import { AdminSettings } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminSettings />
    </Suspense>
  );
}
