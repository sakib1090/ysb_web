import { route } from "@ysb/core/http";
import { onboardingSchema } from "@ysb/core/validators";
import { completeOnboarding } from "@ysb/core/services/auth";

export const POST = route({ auth: true, body: onboardingSchema }, async ({ viewer, body }) => completeOnboarding(viewer, body));
