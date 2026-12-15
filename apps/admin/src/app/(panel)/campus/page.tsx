"use client";
import { Suspense } from "react";
import { AdminCampus } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminCampus />
    </Suspense>
  );
}
