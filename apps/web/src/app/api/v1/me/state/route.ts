import { route } from "@ysb/core/http";
import { composeState } from "@ysb/core/services/me";

export const GET = route({ auth: true }, async ({ viewer }) => composeState(viewer));
