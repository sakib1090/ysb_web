import "server-only";

/**
 * Email delivery behind a small interface. Uses Resend's HTTP API when RESEND_API_KEY is set;
 * otherwise (development) the message is written to the server log so flows remain testable.
 */
export type Mail = { to: string; subject: string; text: string };

export async function sendMail(m: Mail): Promise<{ delivered: boolean }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "YSB <no-reply@example.org>";
  if (!key) {
    if (process.env.NODE_ENV === "production") console.warn(`[email] RESEND_API_KEY not set — "${m.subject}" to ${m.to} was NOT delivered.`);
    else console.info(`[email:dev] to=${m.to} subject="${m.subject}"\n${m.text}`);
    return { delivered: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text }),
  });
  if (!res.ok) {
    console.error("[email] delivery failed", res.status, await res.text().catch(() => ""));
    return { delivered: false };
  }
  return { delivered: true };
}

export const appUrl = (path: string) => `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}${path}`;

/**
 * Queue an email instead of sending it inside the request. The `email.send` job retries failed deliveries
 * with backoff, and removes the message text (which may contain one-time links) once it has been sent.
 */
export async function queueMail(m: Mail) {
  const { enqueue } = await import("../jobs/queue");
  await enqueue("email.send", m);
}
