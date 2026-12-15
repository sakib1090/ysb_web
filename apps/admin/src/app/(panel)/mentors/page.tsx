"use client";
import { Suspense } from "react";
import { AdminMentors } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminMentors />
    </Suspense>
  );
}
