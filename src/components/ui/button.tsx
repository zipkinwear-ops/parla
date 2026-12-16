import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "soft" | "ghost" | "danger" | "accent" | "dark";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const base =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[transform,background-color,box-shadow,filter] duration-150 active:translate-y-[1px] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-brand-ink shadow-[inset_0_-3px_0_rgb(0_0_0/0.18),0_6px_16px_-8px_rgb(10_128_122/0.7)] hover:brightness-110 active:shadow-[inset_0_-1px_0_rgb(0_0_0/0.18)]",
  secondary:
    "border border-line-strong bg-surface text-ink shadow-[inset_0_-2px_0_var(--line)] hover:bg-surface-2",
  soft: "bg-brand-soft text-brand hover:brightness-95 dark:hover:brightness-125",
  ghost: "text-ink-soft hover:bg-surface-2 hover:text-ink",
  danger: "bg-coral-600 text-white shadow-[inset_0_-3px_0_rgb(0_0_0/0.18)] hover:brightness-110",
  accent: "bg-sun-300 text-navy-900 shadow-[inset_0_-3px_0_rgb(0_0_0/0.12)] hover:brightness-105",
  dark: "bg-navy-900 text-white shadow-[inset_0_-3px_0_rgb(0_0_0/0.35)] hover:bg-navy-800 dark:bg-white dark:text-navy-900",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-14 px-7 text-base",
  icon: "h-10 w-10",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type Common = { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Common) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Common) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
