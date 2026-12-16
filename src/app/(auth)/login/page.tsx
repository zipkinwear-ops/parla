import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/current-user";
import { LoginForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Giriş · Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string; verified?: string }> }) {
  if (await getCurrentUser()) redirect("/home");
  const { next, reset, verified } = await searchParams;
  const notice = reset === "1" ? "reset" : verified === "1" ? "verified" : verified === "0" ? "verifyFailed" : undefined;
  return <LoginForm next={typeof next === "string" ? next : undefined} notice={notice} />;
}
