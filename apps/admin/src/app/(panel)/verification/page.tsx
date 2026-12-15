"use client";
import { Suspense } from "react";
import { AdminVerification } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminVerification />
    </Suspense>
  );
}
