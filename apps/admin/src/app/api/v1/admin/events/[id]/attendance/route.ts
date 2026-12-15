import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { attendanceSchema } from "@ysb/core/validators";

/** QR check-in: post the ticket code scanned at the door, or a registration id from the participant list. */
export const POST = route({ permission: ["events.manage", "events.attendance"], body: attendanceSchema }, async ({ viewer, params, body }) => admin.markAttendance(viewer!, params.id, body));
