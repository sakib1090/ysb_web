import type { Instrumentation } from "next";

/** Next.js calls this for every uncaught error while rendering pages or running route handlers. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { captureException } = await import("@ysb/core/monitoring");
  captureException(err, { route: context.routePath, method: request.method, source: "server", extra: { routeType: context.routeType } });
};
