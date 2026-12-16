import { ButtonLink } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";

export default function NotFound() {
  return (
    <main className="grid min-h-[80vh] place-items-center px-6 text-center">
      <div className="flex flex-col items-center">
        <Mascot mood="thinking" size={110} />
        <h1 className="mt-4 text-3xl font-extrabold">404</h1>
        <p className="mt-2 text-ink-soft">Bu sayfayı bulamadık. · We couldn&apos;t find that page.</p>
        <ButtonLink href="/" className="mt-6">
          Ana sayfa · Home
        </ButtonLink>
      </div>
    </main>
  );
}
