import { route } from "@ysb/core/http";
import { lessonSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { setLesson } from "@ysb/core/services/member";

export const PUT = route({ auth: true, body: lessonSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await setLesson(viewer, params.slug, body.lesson, body.done);
  return { saved: true };
});
