import { route, oid } from "@ysb/core/http";
import { completeUpload } from "@ysb/core/services/files";

/** Confirm an upload: the server checks the stored size and the file's real type before accepting it. */
export const POST = route({ auth: true }, async ({ viewer, params }) => completeUpload(viewer, oid(params.id)));
