import { route } from "@ysb/core/http";
import { activityReportUpdateSchema } from "@ysb/core/validators";
import { setReportStatus } from "@ysb/core/services/club";

export const PATCH = route({ auth: true, permission: ["club.reports.write", "campus.review_reports"], body: activityReportUpdateSchema }, async ({ viewer, params, body }) => {
  await setReportStatus(viewer, params.id, body.status);
  return { saved: true };
});
