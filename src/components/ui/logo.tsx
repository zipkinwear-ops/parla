import Link from "next/link";
import { Mascot } from "./mascot";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", className, compact }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 rounded-lg", className)} aria-label="Parla">
      <Mascot size={34} />
      {!compact && <span className="font-display text-2xl font-extrabold tracking-tight">parla</span>}
    </Link>
  );
}
