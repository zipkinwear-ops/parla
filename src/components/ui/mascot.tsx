import { useId } from "react";
import { cn } from "@/lib/utils";

export type MascotMood = "calm" | "happy" | "celebrate" | "thinking" | "cheer" | "listening";

/** "Pip" — Parla's original speech-bubble mascot. Pure SVG, no external assets. */
export function Mascot({ mood = "calm", size = 96, className, title }: { mood?: MascotMood; size?: number; className?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  const closedEyes = mood === "happy" || mood === "celebrate";
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`b${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5DD9D0" />
          <stop offset="0.55" stopColor="#2EC7BD" />
          <stop offset="1" stopColor="#45D097" />
        </linearGradient>
        <radialGradient id={`h${id}`} cx="0.35" cy="0.25" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {mood === "celebrate" && (
        <g>
          <rect x="10" y="20" width="6" height="10" rx="2" fill="#FFBE1F" transform="rotate(-20 13 25)" />
          <rect x="102" y="26" width="6" height="10" rx="2" fill="#FF7563" transform="rotate(25 105 31)" />
          <circle cx="18" cy="48" r="3" fill="#9B86F7" />
          <circle cx="104" cy="54" r="3" fill="#4FA5F8" />
          <path d="M96 10 l2.5 5 5.5 .8 -4 3.9 1 5.5 -5 -2.6 -5 2.6 1 -5.5 -4 -3.9 5.5 -.8z" fill="#FFD04A" />
        </g>
      )}
      {/* sprout */}
      <path d="M60 16 C60 11 60 8 60 6" stroke="#1F8C3E" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M60 8 C65 1 74 1 76 4 C72 10 65 11 60 8Z" fill="#4BCB6C" />
      {/* body */}
      <path
        d="M60 14 C89 14 107 32 107 58 C107 84 89 101 60 101 C54 101 48 100 43 98 L25 107 L30 90 C19 82 13 71 13 58 C13 32 31 14 60 14Z"
        fill={`url(#b${id})`}
      />
      <path d="M60 14 C89 14 107 32 107 58 C107 84 89 101 60 101 C54 101 48 100 43 98 L25 107 L30 90 C19 82 13 71 13 58 C13 32 31 14 60 14Z" fill={`url(#h${id})`} />
      {/* cheeks */}
      <ellipse cx="35" cy="69" rx="7" ry="4.5" fill="#FF9563" opacity="0.55" />
      <ellipse cx="85" cy="69" rx="7" ry="4.5" fill="#FF9563" opacity="0.55" />
      {/* eyes */}
      {closedEyes ? (
        <g stroke="#0E1530" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M39 58 q7 -9 14 0" />
          <path d="M67 58 q7 -9 14 0" />
        </g>
      ) : (
        <g>
          <ellipse cx="46" cy={mood === "thinking" ? 53 : 56} rx="7" ry="8" fill="#0E1530" />
          <ellipse cx="74" cy={mood === "thinking" ? 53 : 56} rx="7" ry="8" fill="#0E1530" />
          <circle cx={mood === "thinking" ? 48 : 43.5} cy={mood === "thinking" ? 50 : 53} r="2.4" fill="#fff" />
          <circle cx={mood === "thinking" ? 76 : 71.5} cy={mood === "thinking" ? 50 : 53} r="2.4" fill="#fff" />
        </g>
      )}
      {/* mouth */}
      {mood === "happy" || mood === "celebrate" || mood === "cheer" ? (
        <g>
          <path d="M49 70 q11 15 22 0 z" fill="#0E1530" />
          <path d="M54 76 q6 5 12 0 q-6 -3 -12 0z" fill="#FF7563" />
        </g>
      ) : mood === "thinking" ? (
        <circle cx="62" cy="74" r="3.5" fill="#0E1530" />
      ) : (
        <path d="M52 72 q8 7 16 0" stroke="#0E1530" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      )}
      {mood === "thinking" && (
        <g fill="#9B86F7">
          <circle cx="98" cy="22" r="3" />
          <circle cx="106" cy="13" r="4" />
          <circle cx="90" cy="30" r="2" />
        </g>
      )}
      {mood === "listening" && (
        <g fill="none" stroke="#2B87EE" strokeWidth="3" strokeLinecap="round">
          <path d="M110 48 q6 10 0 20" />
          <path d="M115 42 q10 16 0 32" opacity="0.6" />
        </g>
      )}
      {mood === "cheer" && (
        <path d="M100 30 l3 6 6.5 1 -4.7 4.6 1.1 6.4 -5.9 -3.1 -5.9 3.1 1.1 -6.4 -4.7 -4.6 6.5 -1z" fill="#FFD04A" />
      )}
    </svg>
  );
}
