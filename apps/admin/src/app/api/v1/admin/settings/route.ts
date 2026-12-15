import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { settingsSchema } from "@ysb/core/validators";
import { getSettings } from "@ysb/core/services/platform";

export const GET = route({ permission: "settings.manage" }, async () => ({ settings: await getSettings(), integrations: admin.integrationStatus() }));
export const PUT = route({ permission: "settings.manage", body: settingsSchema }, async ({ viewer, body }) => ({ settings: await admin.updateSettings(viewer!, body), integrations: admin.integrationStatus() }));
