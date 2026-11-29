import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ??
  "http://localhost:3000";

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
};

export const viewport: Viewport = {
  themeColor: "#dc2626",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
