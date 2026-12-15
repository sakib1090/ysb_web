import type { Workflow } from "@ysb/shared";

/**
 * Publishing workflow for pages, news and stories (docs/CMS.md → Publishing workflow).
 *
 *   draft ──submit──▶ in_review ──approve──▶ approved ──publish──▶ published
 *     ▲                  │ return               │ schedule ─▶ scheduled ─(time)─▶ published
 *     └──────────────────┴──────────────────────┘
 *   any ──unpublish──▶ draft (offline)    any ──archive──▶ archived ──restore──▶ draft
 *
 * Live content and pending edits are separate: visitors keep seeing the published version while editors work
 * on a draft, and nothing changes on the website until "publish". Editing anything that was in review,
 * approved or scheduled sends it back to draft, so an approval always covers exactly what goes live.
 */
export type WfAction = "save" | "submit" | "approve" | "return" | "publish" | "schedule" | "unpublish" | "archive" | "restore";
export type WfPerms = { edit: boolean; review: boolean; publish: boolean };
export type WfState = { workflow: Workflow; live: boolean; hasDraft: boolean };

export type WfResult = { ok: true; workflow: Workflow; live: boolean } | { ok: false; error: string };

const fail = (error: string): WfResult => ({ ok: false, error });

export function transition(state: WfState, action: WfAction, perms: WfPerms, requireApproval: boolean): WfResult {
  const { workflow, live, hasDraft } = state;
  const canGoLive = workflow === "approved" || !requireApproval || perms.review;
  switch (action) {
    case "save":
      if (!perms.edit) return fail("You don't have permission to edit content.");
      if (workflow === "archived") return fail("Restore this item before editing it.");
      return { ok: true, workflow: "draft", live };
    case "submit":
      if (!perms.edit) return fail("You don't have permission to edit content.");
      if (workflow !== "draft") return fail("Only drafts can be submitted for review.");
      if (live && !hasDraft) return fail("There are no changes to review.");
      return { ok: true, workflow: "in_review", live };
    case "approve":
      if (!perms.review) return fail("You don't have permission to review content.");
      if (workflow !== "in_review") return fail("Only items in review can be approved.");
      return { ok: true, workflow: "approved", live };
    case "return":
      if (!perms.review) return fail("You don't have permission to review content.");
      if (workflow !== "in_review" && workflow !== "approved") return fail("Only items in review or approved can be returned.");
      return { ok: true, workflow: "draft", live };
    case "publish":
    case "schedule":
      if (!perms.publish) return fail("You don't have permission to publish content.");
      if (workflow === "archived") return fail("Restore this item before publishing it.");
      if (workflow === "published" && !hasDraft) return fail("There are no changes to publish.");
      if (workflow !== "scheduled" && !canGoLive) return fail("This needs a reviewer's approval before it can go live.");
      return action === "publish" ? { ok: true, workflow: "published", live: true } : { ok: true, workflow: "scheduled", live };
    case "unpublish":
      if (!perms.publish) return fail("You don't have permission to unpublish content.");
      if (!live) return fail("This isn't on the website.");
      return { ok: true, workflow: "draft", live: false };
    case "archive":
      if (!perms.publish) return fail("You don't have permission to archive content.");
      if (workflow === "archived") return fail("Already archived.");
      return { ok: true, workflow: "archived", live: false };
    case "restore":
      if (!perms.publish) return fail("You don't have permission to restore archived content.");
      if (workflow !== "archived") return fail("Only archived items can be restored.");
      return { ok: true, workflow: "draft", live: false };
  }
}
