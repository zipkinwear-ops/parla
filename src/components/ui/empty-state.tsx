import { Mascot, type MascotMood } from "./mascot";

export function EmptyState({ title, body, action, mood = "calm" }: { title: string; body?: string; action?: React.ReactNode; mood?: MascotMood }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line-strong bg-surface/60 px-6 py-10 text-center">
      <Mascot mood={mood} size={88} />
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-ink-soft">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
