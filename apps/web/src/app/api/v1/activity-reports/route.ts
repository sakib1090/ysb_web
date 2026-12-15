import { route } from "@ysb/core/http";
import { activityReportSchema } from "@ysb/core/validators";
import { createReport } from "@ysb/core/services/club";

export const POST = route({ auth: true, permission: "club.reports.write", body: activityReportSchema }, async ({ viewer, body }) => createReport(viewer, body));
