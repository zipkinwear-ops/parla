import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Noto_Naskh_Arabic, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const heading = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-heading", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });
const arabic = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-arabic-face", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Parla — Yapay zekâ dil ikizin", template: "%s · Parla" },
  description: "Yedi dilde kısa dersler, aralıklı tekrar, konuşma pratiği ve hatalarını Türkçe açıklayan bir yapay zekâ öğretmen.",
  applicationName: "Parla",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Parla", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#090e22" },
  ],
};

// Runs before first paint: applies the saved theme (light/dark/system) without a flash.
const themeScript = `(function(){try{var t=localStorage.getItem("parla-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${heading.variable} ${body.variable} ${arabic.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
