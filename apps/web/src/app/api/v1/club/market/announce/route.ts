import { route } from "@ysb/core/http";
import { announceWinner } from "@ysb/core/services/club";

export const POST = route({ auth: true, permission: "club.market.manage" }, async ({ viewer }) => announceWinner(viewer));
