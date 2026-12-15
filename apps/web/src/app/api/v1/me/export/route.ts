import { route } from "@ysb/core/http";
import { exportMyData } from "@ysb/core/services/member";

export const GET = route({ auth: true, rateLimit: { name: "export", limit: 10, windowSec: 3600, by: "user" } }, async ({ viewer }) => {
  const data = await exportMyData(viewer);
  return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="ysb-my-data.json"', "Cache-Control": "no-store" } });
});
