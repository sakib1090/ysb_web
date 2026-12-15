import { route } from "@ysb/core/http";
import { fileCreateSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { createUpload } from "@ysb/core/services/files";

/** Start an upload: returns the file record and a presigned PUT (5 minutes) for the browser. */
export const POST = route({ auth: true, body: fileCreateSchema, rateLimit: { name: "upload", ...LIMITS.upload, by: "user" } }, async ({ viewer, body }) => createUpload(viewer, body));
