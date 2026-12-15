import { route } from "@ysb/core/http";
import { listMyFiles } from "@ysb/core/services/files";

export const GET = route({ auth: true }, async ({ viewer }) => ({ files: await listMyFiles(viewer) }));
