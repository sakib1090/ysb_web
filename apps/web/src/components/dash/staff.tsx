"use client";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { roleLabels } from "@ysb/shared";
import { useDemo } from "@/lib/store";
import { adminUrl } from "@/lib/admin-url";
import { Button, Card } from "../ui/primitives";
import { PageHeader } from "./shell";

/** Website dashboard for staff roles: their tools live in the separate Admin Panel. */
export function StaffOverview() {
  const role = useDemo((s) => s.activeRole);
  return (
    <div>
      <PageHeader title="Overview" description={role ? roleLabels[role] : undefined} />
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          <ShieldCheck className="size-6" />
        </span>
        <div className="flex-1">
          <p className="font-semibold">Your tools are in the Admin Panel</p>
          <p className="mt-1 text-sm text-ink-500">Website content, verification, programmes and settings are managed at the Admin Panel, which has its own sign-in and two-factor check.</p>
        </div>
        <Button href={adminUrl("/")}>
          Open Admin Panel <ArrowUpRight className="size-4" />
        </Button>
      </Card>
    </div>
  );
}
