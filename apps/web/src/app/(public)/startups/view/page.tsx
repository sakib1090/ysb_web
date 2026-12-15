"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BusinessProfile } from "@/components/site/profiles";
import { Skeleton } from "@/components/ui/primitives";

/** Profile page for businesses created in the demo (stored client-side). */
function Inner() {
  const id = useSearchParams().get("id") ?? "";
  return <BusinessProfile id={id} />;
}
export default function Page() {
  return (
    <Suspense fallback={<div className="container-page py-20"><Skeleton className="h-64" /></div>}>
      <Inner />
    </Suspense>
  );
}
