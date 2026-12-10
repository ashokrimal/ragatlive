import type { Metadata, Viewport } from "next";
import {
  Bricolage_Grotesque,
  IBM_Plex_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { ChatBot } from "@/components/ChatBot";
import { DevNotice } from "@/components/DevNotice";
import { GlobalShortcuts } from "@/components/GlobalShortcuts";
import { AccessibilityProvider } from "@/components/AccessibilityProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { MotionProvider } from "@/components/MotionProvider";
import { PwaInstall } from "@/components/PwaInstall";
import { SkipLink } from "@/components/SkipLink";
import { ToastProvider } from "@/components/Toast";
import "./globals.css";

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display-face",
  display: "swap",
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body-face",
  display: "swap",
});

const monoFont = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-face",
  display: "swap",
});

const nepaliFont = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-nepali-face",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ??
  "https://ragatlive.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "RagatLive — live blood requests across Nepal",
    template: "%s · RagatLive",
  },
  description:
    "Zero-login emergency blood coordination for Nepal. Post via web or WhatsApp, share a live status link, and close the request the moment blood is found.",
  applicationName: "RagatLive",
  keywords: [
    "blood donation Nepal",
    "blood request",
    "ragat",
    "emergency blood",
    "WhatsApp blood bot",
  ],
  openGraph: {
    type: "website",
    siteName: "RagatLive",
    title: "RagatLive — live blood requests across Nepal",
    description:
      "Real-time blood requests from hospitals across all 77 districts. Post via web or WhatsApp. Status updates live.",
    url: siteUrl,
  },
  twitter: {
    card: "summary_large_image",
    title: "RagatLive — live blood requests across Nepal",
    description:
      "Real-time blood requests from hospitals across all 77 districts. Post via web or WhatsApp.",
  },
  // Installable app: manifest + launcher icons (Chrome/Android, desktop, iOS).
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
      { url: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "RagatLive",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#c91832",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable} ${nepaliFont.variable}`}
    >
      <body>
        <LanguageProvider>
          <AccessibilityProvider>
            <MotionProvider>
              <SkipLink />
            <ToastProvider>
              <DevNotice />
              {children}
              <GlobalShortcuts />
              <PwaInstall />
              <ChatBot />
            </ToastProvider>
            </MotionProvider>
          </AccessibilityProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
