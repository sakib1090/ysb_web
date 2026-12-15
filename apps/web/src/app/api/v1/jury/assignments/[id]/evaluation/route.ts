import { route } from "@ysb/core/http";
import { evaluationSchema } from "@ysb/core/validators";
import { submitEvaluation } from "@ysb/core/services/admin";

/** Jury members score their own assignments; identity is checked against the jury record. */
export const POST = route({ auth: true, body: evaluationSchema }, async ({ viewer, params, body }) => {
  await submitEvaluation(viewer, params.id, body);
  return { submitted: true };
});
