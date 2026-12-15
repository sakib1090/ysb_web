import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { contentUpsertSchema } from "@ysb/core/validators";

export const GET = route({ permission: "content.publish" }, async () => admin.listContent());
export const POST = route({ permission: "content.publish", body: contentUpsertSchema }, async ({ viewer, body }) => admin.upsertContent(viewer!, null, body));
