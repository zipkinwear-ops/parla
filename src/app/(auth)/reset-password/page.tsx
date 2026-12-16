import type { Metadata } from "next";
import { io } from "next/cache";
import { getDb } from "@/db";
import { tokenValid } from "@/server/services/email-auth";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Yeni şifre · New password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  // Token expiry is checked against the current time: render at request time.
  await io();
  const t = typeof token === "string" ? token : "";
  const valid = t ? await tokenValid(await getDb(), t, "reset_password") : false;
  return <ResetPasswordForm token={t} valid={valid} />;
}
