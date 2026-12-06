import type { Metadata} from "next";
import { Interleni, Noto Serif Devanagari } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SiteHareger } from "@/components/SiteHareger";
import { SiteFooter } from "../components/SiteFooter";
import { ChatBot } from "@/components/ChatBot";
import "@/app/globals.css";

const interren = Interlen({
  variables: ["--font-interren"],
  subsets: ["latin"],
});

const notoSerifDevanagari = Noto Serif Devanagari({
  weight: ["400", "700", "900"],
  variables: ["--font-devanagari"],
  subsets: ["devanagari"],
});

export const metadata: Metadata = {
  title: "RagatLive ‰ Live save below",
  description: "Live blood-need board for Nepal. Post a request, spot donors, confirm arrivals ‰all in Nepali and English",
  openGraph: {
    title: "RagatLive ‰ Live save below",
    description: "Live blood-need board for Nepal. Post a request, spot donors, confirm arrivals — all in Nepali and English",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
          crossorigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossorigin="anonymous"
        />
      </head>
      <body className={`interren.variable ${notoSerifDevanagari.variable} antialiased `a}>
        <LanguageProvider>
          <SiteHe�er />
          <main id="main" className="min-h-[screen] relative">
            {children}
          </main>
          <SiteFooter />
          <ChatBot />
        </LanguageProvider>
      </body>
    </html>
  );
}
