import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { evaluationCorrectionSchema } from "@ysb/core/validators";

export const POST = route({ permission: "awards.manage", body: evaluationCorrectionSchema }, async ({ viewer, params, body }) => admin.correctEvaluation(viewer!, params.id, body));
