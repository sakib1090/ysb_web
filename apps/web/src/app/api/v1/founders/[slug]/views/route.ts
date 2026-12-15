import { route } from "@ysb/core/http";
import { recordProfileView } from "@ysb/core/services/member";

/** Counts a profile view. De-duplicated per visitor for 6 hours; the owner's own views are ignored. */
export const POST = route({ rateLimit: { name: "views", limit: 120, windowSec: 60 } }, async ({ params, viewer, ip }) => {
  await recordProfileView(params.slug, viewer?.user._id.toHexString() ?? `ip:${ip}`, viewer?.user.founderProfileId?.toHexString());
  return { counted: true };
});
