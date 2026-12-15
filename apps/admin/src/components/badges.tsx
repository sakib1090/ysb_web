import { BadgeCheck } from "lucide-react";
import { verificationLabels, WORKFLOW_LABELS, type VerificationStatus, type Workflow } from "@ysb/shared";
import { Badge } from "@ysb/ui/primitives";

export function VerificationBadge({ status, compact }: { status: VerificationStatus; compact?: boolean }) {
  if (status === "verified")
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
        <BadgeCheck className="size-4 fill-brand-600 text-white" />
        {!compact && "Verified"}
      </span>
    );
  if (compact) return null;
  return <Badge tone={status === "rejected" ? "red" : status === "not_submitted" ? "neutral" : "amber"}>{verificationLabels[status]}</Badge>;
}

const WF_TONE: Record<Workflow, "green" | "amber" | "blue" | "neutral" | "outline" | "red"> = {
  draft: "neutral", in_review: "amber", approved: "blue", scheduled: "blue", published: "green", archived: "outline",
};

/** Workflow state, plus "Live" / "Changes pending" so editors know what visitors currently see. */
export function WorkflowBadge({ workflow, live, pending }: { workflow: Workflow; live?: boolean; pending?: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge tone={WF_TONE[workflow]}>{WORKFLOW_LABELS[workflow]}</Badge>
      {live && workflow !== "published" && <Badge tone="green">Live</Badge>}
      {pending && live && <Badge tone="outline">Changes not live</Badge>}
    </span>
  );
}
