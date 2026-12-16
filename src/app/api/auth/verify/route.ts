import { NextResponse } from "next/server";
import { readSessionUserId } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { verifyEmail } from "@/server/services/email-auth";

/** Target of the confirmation link in the verification email. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const ok = (await rateLimit(`verify-link:${token.slice(0, 12)}`, 20, 60 * 60_000)).ok && (await verifyEmail(token));
  const signedIn = !!(await readSessionUserId());
  const base = (process.env.APP_URL || url.origin).replace(/\/$/, "");
  const target = signedIn ? `/settings?verified=${ok ? 1 : 0}` : `/login?verified=${ok ? 1 : 0}`;
  return NextResponse.redirect(`${base}${target}`, { headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" } });
}
