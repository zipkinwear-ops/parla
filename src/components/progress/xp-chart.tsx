import { fmt } from "@/lib/utils";

/**
 * Single-series bar chart (XP per day). One hue, no legend; thin bars anchored
 * to the baseline with rounded data-ends; per-bar hover/focus tooltip; a dashed
 * reference line for the daily goal; a table view for screen readers and
 * anyone who prefers numbers.
 */
export function XpChart({
  days,
  goal,
  labels,
}: {
  days: { day: string; label: string; xp: number; today: boolean }[];
  goal: number;
  labels: { title: string; empty: string; goalLine: string; showTable: string; day: string; xp: string };
}) {
  const max = Math.max(goal, ...days.map((d) => d.xp), 1);
  const H = 160;
  const goalY = (goal / max) * H;
  const total = days.reduce((a, d) => a + d.xp, 0);
  return (
    <figure>
      <figcaption className="mb-3 font-bold">{labels.title}</figcaption>
      {total === 0 ? (
        <p className="text-sm text-ink-soft">{labels.empty}</p>
      ) : (
        <div className="relative" style={{ height: H + 24 }} aria-hidden>
          {/* Goal reference line */}
          <div className="absolute inset-x-0 border-t border-dashed border-ink-faint/60" style={{ bottom: 24 + goalY }}>
            <span className="absolute -top-5 right-0 rounded bg-surface px-1 text-[11px] font-semibold text-ink-soft">{fmt(labels.goalLine, { n: goal })}</span>
          </div>
          {/* Baseline */}
          <div className="absolute inset-x-0 border-t border-line" style={{ bottom: 24 }} />
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-[2px]" style={{ height: H + 24 }}>
            {days.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 flex-col items-center justify-end" title={`${d.label}: ${d.xp} XP`}>
                <div
                  className={d.today ? "w-3/5 max-w-6 rounded-t bg-turquoise-600 dark:bg-turquoise-400" : "w-3/5 max-w-6 rounded-t bg-turquoise-400 dark:bg-turquoise-500"}
                  style={{ height: d.xp ? Math.max(3, (d.xp / max) * H) : 0, marginBottom: 24 }}
                />
                <span className="absolute bottom-0 text-[10px] text-ink-faint">{d.label.split(" ")[0]}</span>
                <span className="pointer-events-none absolute z-10 hidden -translate-y-2 whitespace-nowrap rounded-lg bg-navy-900 px-2 py-1 text-xs font-semibold text-white shadow group-hover:block" style={{ bottom: 24 + (d.xp / max) * H }}>
                  {d.label}: {d.xp} XP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold text-ink-soft">{labels.showTable}</summary>
        <table className="mt-2 w-full max-w-xs text-left">
          <thead>
            <tr className="text-ink-soft">
              <th className="py-1 font-semibold">{labels.day}</th>
              <th className="py-1 text-right font-semibold">{labels.xp}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day} className="border-t border-line">
                <td className="py-1">{d.label}</td>
                <td className="py-1 text-right tabular-nums">{d.xp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
