"use client";
import { Suspense } from "react";
import { AdminAnalytics } from "@/components/admin-screens";

export default function Page() {
  return (
    <Suspense>
      <AdminAnalytics />
    </Suspense>
  );
}
