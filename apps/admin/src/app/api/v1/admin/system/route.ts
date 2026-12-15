import { route } from "@ysb/core/http";
import { getDb } from "@ysb/core/db/client";
import { migrationStatus } from "@ysb/core/db/migrations";
import { queueStats } from "@ysb/core/jobs/queue";
import * as admin from "@ysb/core/services/admin";

/** Operations view: integrations, job queue backlog and migration status. */
export const GET = route({ permission: "settings.manage" }, async () => ({
  integrations: admin.integrationStatus(),
  jobs: await queueStats(),
  migrations: await migrationStatus(await getDb()),
}));
