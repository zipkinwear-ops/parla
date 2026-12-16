import { Providers } from "@/components/app/providers";

/** Full-screen, distraction-free flows: onboarding, placement, lessons, reviews. */
export default function FocusLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <div className="min-h-screen bg-bg">{children}</div>
    </Providers>
  );
}
