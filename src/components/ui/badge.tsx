import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { toneClasses, type Tone } from "./tone";

export function Badge({ tone = "navy", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  const t = toneClasses[tone];
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", t.soft, t.text, className)}
      {...props}
    />
  );
}
