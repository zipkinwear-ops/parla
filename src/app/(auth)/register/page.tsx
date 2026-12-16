import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/current-user";
import { RegisterForm } from "@/components/auth/auth-forms";
import { features, signupMode } from "@/lib/env";
import { hasAnyAccount } from "@/server/services/accounts";

export const metadata: Metadata = { title: "Kayıt · Sign up" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/home");
  // A single-owner installation that already has its owner only signs in.
  if (signupMode() === "single" && (await hasAnyAccount())) redirect("/login");
  return <RegisterForm personal={features.personal()} />;
}
