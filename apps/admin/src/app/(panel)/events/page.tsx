"use client";
import { Suspense } from "react";
import { AdminEvents } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminEvents />
    </Suspense>
  );
}
