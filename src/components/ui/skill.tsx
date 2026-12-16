import { AudioWaveform, BookA, BookOpen, Headphones, Mic, PenLine, Puzzle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { toneClasses, type Tone } from "./tone";

export const SKILLS = ["vocabulary", "grammar", "listening", "speaking", "reading", "writing", "pronunciation"] as const;
export type Skill = (typeof SKILLS)[number];

export const skillMeta: Record<Skill, { icon: LucideIcon; tone: Tone }> = {
  vocabulary: { icon: BookA, tone: "turquoise" },
  grammar: { icon: Puzzle, tone: "lavender" },
  listening: { icon: Headphones, tone: "sky" },
  speaking: { icon: Mic, tone: "coral" },
  reading: { icon: BookOpen, tone: "sun" },
  writing: { icon: PenLine, tone: "peach" },
  pronunciation: { icon: AudioWaveform, tone: "leaf" },
};

export function SkillIcon({ skill, size = "md", className }: { skill: Skill; size?: "sm" | "md" | "lg"; className?: string }) {
  const m = skillMeta[skill];
  const Icon = m.icon;
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  const ic = size === "sm" ? 16 : size === "lg" ? 26 : 21;
  return (
    <span className={cn("inline-grid shrink-0 place-items-center", box, toneClasses[m.tone].soft, toneClasses[m.tone].text, className)}>
      <Icon size={ic} strokeWidth={2.2} aria-hidden />
    </span>
  );
}

export function IconTile({ icon: Icon, tone, size = "md", className }: { icon: LucideIcon; tone: Tone; size?: "sm" | "md" | "lg"; className?: string }) {
  const box = size === "sm" ? "h-8 w-8 rounded-lg" : size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  const ic = size === "sm" ? 16 : size === "lg" ? 26 : 21;
  return (
    <span className={cn("inline-grid shrink-0 place-items-center", box, toneClasses[tone].soft, toneClasses[tone].text, className)}>
      <Icon size={ic} strokeWidth={2.2} aria-hidden />
    </span>
  );
}
