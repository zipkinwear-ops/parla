import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { errorInfo, logger } from "@/lib/logger";

/**
 * Outgoing email.
 *  - SMTP_URL + EMAIL_FROM → real delivery through any SMTP provider
 *    (e.g. smtps://user:pass@smtp.example.com:465).
 *  - EMAIL_TRANSPORT=outbox → development/testing only: messages are written
 *    as JSON files to EMAIL_OUTBOX_DIR instead of being sent. Refused when
 *    NODE_ENV=production, so it can never stand in for real delivery.
 *  - Neither → email is "not configured" and the UI says so.
 */
export type Email = { to: string; subject: string; text: string; html: string };

function outboxDir() {
  return process.env.EMAIL_OUTBOX_DIR || path.join(process.cwd(), ".data", "outbox");
}

function mode(): "smtp" | "outbox" | null {
  if (process.env.SMTP_URL && process.env.EMAIL_FROM) return "smtp";
  if (process.env.EMAIL_TRANSPORT === "outbox" && process.env.NODE_ENV !== "production") return "outbox";
  return null;
}

export function emailConfigured(): boolean {
  return mode() !== null;
}

let transport: Transporter | null = null;

export async function sendEmail(msg: Email): Promise<boolean> {
  const m = mode();
  if (!m) return false;
  try {
    if (m === "outbox") {
      const dir = outboxDir();
      await fs.mkdir(dir, { recursive: true });
      const file = path.join(dir, `${Date.now()}-${randomUUID()}.json`);
      await fs.writeFile(file, JSON.stringify({ from: "outbox@localhost", ...msg, at: new Date().toISOString() }, null, 2));
      return true;
    }
    transport ??= nodemailer.createTransport(process.env.SMTP_URL!);
    await transport.sendMail({ from: process.env.EMAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    return true;
  } catch (err) {
    // Never log the address or the body: they may contain one-time links.
    logger.error("email.send_failed", errorInfo(err));
    return false;
  }
}
