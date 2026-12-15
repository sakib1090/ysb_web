import { route } from "@ysb/core/http";
import { ticketFor } from "@ysb/core/services/member";

export const GET = route({ auth: true }, async ({ viewer, params }) => ticketFor(viewer, params.slug));
