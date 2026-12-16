import { cn, clamp } from "@/lib/utils";
import { toneClasses, type Tone } from "./tone";

export function ProgressBar({ value, tone = "turquoise", className, label, size = "md" }: { value: number; tone?: Tone; className?: string; label?: string; size?: "sm" | "md" | "lg" }) {
  const pct = clamp(value, 0, 1) * 100;
  const h = size === "sm" ? "h-1.5" : size === "lg" ? "h-4" : "h-2.5";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("w-full overflow-hidden rounded-full bg-surface-3", h, className)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", toneClasses[tone].bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}

const ringStroke: Record<Tone, string> = {
  turquoise: "var(--color-turquoise-500)",
  mint: "var(--color-mint-400)",
  sky: "var(--color-sky-500)",
  lavender: "var(--color-lavender-500)",
  coral: "var(--color-coral-500)",
  sun: "var(--color-sun-400)",
  peach: "var(--color-peach-400)",
  leaf: "var(--color-leaf-500)",
  navy: "var(--color-navy-600)",
};

export function ProgressRing({ value, size = 64, stroke = 7, tone = "turquoise", children, label }: { value: number; size?: number; stroke?: number; tone?: Tone; children?: React.ReactNode; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = clamp(value, 0, 1);
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(pct * 100)}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringStroke[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
