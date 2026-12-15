import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";

export const GET = route({ permission: "campus.applications.review" }, async () => admin.listCampusApplications());
