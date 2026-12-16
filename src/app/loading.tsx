import { Mascot } from "@/components/ui/mascot";

export default function Loading() {
  return (
    <div className="grid min-h-[70vh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <Mascot mood="thinking" size={72} className="animate-float" />
        <div className="skeleton h-3 w-40" />
        <span className="sr-only">Yükleniyor… / Loading…</span>
      </div>
    </div>
  );
}
