/** Address of the separate Admin Panel app (admin.<domain>). Set NEXT_PUBLIC_ADMIN_URL in each environment. */
export function adminUrl(path = "/") {
  const base = (process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001").replace(/\/$/, "");
  return `${base}${path}`;
}
