import type { Metadata } from "next";
import { connection } from "next/server";
import { emailConfigured } from "@/lib/email";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Şifre sıfırlama · Reset password" };

export default async function ForgotPasswordPage() {
  // Configuration is read at request time, not baked into the build.
  await connection();
  return <ForgotPasswordForm emailConfigured={emailConfigured()} />;
}
