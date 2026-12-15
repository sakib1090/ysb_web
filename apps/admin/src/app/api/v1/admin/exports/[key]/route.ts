import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { audit } from "@ysb/core/services/platform";

export const GET = route({ permission: ["reports.export", "users.manage", "awards.manage", "audit.view"] }, async ({ viewer, params }) => {
  const key = params.key.replace(/\.csv$/, "");
  const { name, rows } = await admin.reportCSV(key);
  await audit(viewer, "Report exported", name);
  return new Response(admin.toCSV(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="ysb-${name}.csv"`, "Cache-Control": "no-store" } });
});
