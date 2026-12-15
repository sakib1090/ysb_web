"use client";
import { Suspense } from "react";
import { AdminUsers } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminUsers />
    </Suspense>
  );
}
