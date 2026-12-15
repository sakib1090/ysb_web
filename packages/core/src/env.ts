/**
 * Deployment environment. `APP_ENV` is the source of truth (development | staging | production);
 * when it is unset, NODE_ENV=production counts as production. Staging servers run with
 * NODE_ENV=production but APP_ENV=staging, which is what allows demo data there and never in production.
 */
export type AppEnv = "development" | "test" | "staging" | "production";

export function appEnv(): AppEnv {
  const v = process.env.APP_ENV;
  if (v === "development" || v === "test" || v === "staging" || v === "production") return v;
  if (process.env.VERCEL_ENV === "production") return "production";
  if (process.env.NODE_ENV === "production") return "production";
  if (process.env.NODE_ENV === "test") return "test";
  return "development";
}

export const isProduction = () => appEnv() === "production";

/** Demo accounts and demo data are never available in production, whatever the other flags say. */
export const demoAllowed = () => !isProduction() && process.env.DEMO_LOGIN_ENABLED === "true";
