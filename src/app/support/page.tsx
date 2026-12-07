import type { Metadata } from "next";
import { SupportPageClient } from "@/components/SupportPageClient";

export const metadata: Metadata = {
  title: "Support the project",
  description:
    "RagatLive is free and open source. Help fund hosting, WhatsApp/SMS costs and the domain so it keeps running for every family that needs blood.",
  alternates: { canonical: "/support" },
  openGraph: {
    title: "Support RagatLive",
    description:
      "Fund the servers, messaging and domain that keep RagatLive free for everyone in Nepal.",
    url: "/support",
  },
};

export default function SupportPage() {
  return <SupportPageClient />;
}
