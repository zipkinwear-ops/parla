import { readSessionUserId } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { exportUserData } from "@/server/services/accounts";

/** GDPR Art. 15/20 · KVKK md. 11 — download everything we store about the signed-in user. */
export async function GET() {
  const userId = await readSessionUserId();
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!(await rateLimit(`export:${userId}`, 5, 60 * 60_000)).ok) return Response.json({ error: "rate_limited" }, { status: 429 });
  const data = await exportUserData(userId);
  if (!data) return Response.json({ error: "not_found" }, { status: 404 });
  logger.info("account.exported", { userId });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="parla-data-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
