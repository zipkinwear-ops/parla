import Link from "next/link";
import { Providers } from "@/components/app/providers";
import { Logo } from "@/components/ui/logo";
import { Mascot } from "@/components/ui/mascot";
import { ThemeToggle } from "@/components/app/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <div className="hero-mesh flex min-h-screen flex-col">
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
          <Logo />
          <ThemeToggle />
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-5 pb-16 pt-4 sm:items-center">
          <div className="w-full max-w-md">
            <div className="mb-4 flex justify-center">
              <Mascot mood="cheer" size={80} className="animate-float" />
            </div>
            {children}
          </div>
        </main>
        <footer className="pb-6 text-center text-sm text-ink-soft">
          <Link href="/privacy" className="hover:text-ink">
            KVKK · GDPR
          </Link>
        </footer>
      </div>
    </Providers>
  );
}
