/** A one-line status message shown after a redirecting form action. */
export function Flash({ tone, children }: { tone: "ok" | "warn"; children: React.ReactNode }) {
  return (
    <p
      role="status"
      className={
        tone === "ok"
          ? "mb-4 rounded-xl bg-leaf-100 px-4 py-3 font-semibold text-leaf-700 dark:bg-leaf-500/15 dark:text-leaf-200"
          : "mb-4 rounded-xl bg-sun-100 px-4 py-3 font-semibold text-sun-700 dark:bg-sun-400/15 dark:text-sun-200"
      }
    >
      {children}
    </p>
  );
}
