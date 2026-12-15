"use client";
import { SecurityCard } from "@/components/mfa";
import { PageHeader } from "@/components/shell";
import { useSession } from "@/lib/session";
import { Card } from "@ysb/ui/primitives";
import { roleLabels } from "@ysb/shared";

export default function Account() {
  const me = useSession();
  return (
    <>
      <PageHeader title="Your security" description="Two-factor authentication protects every Admin Panel account." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <SecurityCard />
        <Card className="h-fit p-5 text-sm">
          <p className="font-medium">{me.name}</p>
          <p className="text-ink-500">{me.email}</p>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-400">Roles</p>
          <ul className="mt-1.5 space-y-1">
            {me.roles.map((r) => (
              <li key={r}>{roleLabels[r] ?? r}</li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-500">Roles are granted by a National Admin under Users &amp; roles. Change your password on the website.</p>
        </Card>
      </div>
    </>
  );
}
