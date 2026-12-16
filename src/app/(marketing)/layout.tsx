import { Providers } from "@/components/app/providers";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <Providers>{children}</Providers>;
}
