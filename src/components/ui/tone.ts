export type Tone = "turquoise" | "mint" | "sky" | "lavender" | "coral" | "sun" | "peach" | "leaf" | "navy";

/** Pre-declared class sets so Tailwind can see every class statically. */
export const toneClasses: Record<Tone, { soft: string; text: string; solid: string; ring: string; bar: string }> = {
  turquoise: { soft: "bg-turquoise-50 dark:bg-turquoise-400/12", text: "text-turquoise-700 dark:text-turquoise-300", solid: "bg-turquoise-500", ring: "ring-turquoise-300", bar: "bg-turquoise-500" },
  mint: { soft: "bg-mint-50 dark:bg-mint-400/12", text: "text-mint-700 dark:text-mint-300", solid: "bg-mint-400", ring: "ring-mint-300", bar: "bg-mint-400" },
  sky: { soft: "bg-sky-50 dark:bg-sky-400/12", text: "text-sky-700 dark:text-sky-300", solid: "bg-sky-500", ring: "ring-sky-300", bar: "bg-sky-500" },
  lavender: { soft: "bg-lavender-50 dark:bg-lavender-400/12", text: "text-lavender-700 dark:text-lavender-300", solid: "bg-lavender-500", ring: "ring-lavender-300", bar: "bg-lavender-500" },
  coral: { soft: "bg-coral-50 dark:bg-coral-400/12", text: "text-coral-700 dark:text-coral-300", solid: "bg-coral-500", ring: "ring-coral-300", bar: "bg-coral-500" },
  sun: { soft: "bg-sun-50 dark:bg-sun-400/12", text: "text-sun-700 dark:text-sun-300", solid: "bg-sun-400", ring: "ring-sun-300", bar: "bg-sun-400" },
  peach: { soft: "bg-peach-50 dark:bg-peach-400/12", text: "text-peach-700 dark:text-peach-300", solid: "bg-peach-400", ring: "ring-peach-300", bar: "bg-peach-400" },
  leaf: { soft: "bg-leaf-50 dark:bg-leaf-400/12", text: "text-leaf-700 dark:text-leaf-300", solid: "bg-leaf-500", ring: "ring-leaf-300", bar: "bg-leaf-500" },
  navy: { soft: "bg-navy-50 dark:bg-navy-700/50", text: "text-navy-700 dark:text-navy-200", solid: "bg-navy-700", ring: "ring-navy-300", bar: "bg-navy-600" },
};
