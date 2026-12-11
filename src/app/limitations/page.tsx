import type { Metadata } from "next";

import { LimitationsPageClient } from "@/components/LimitationsPageClient";

export const metadata: Metadata = {
  title: "What works and what is limited",
  description:
    "A plain-language list of what RagatLive can do today, what is limited, what is not ready, and what to do in an emergency instead.",
  alternates: { canonical: "/limitations" },
  openGraph: {
    title: "RagatLive limits and readiness",
    description:
      "What works today, what is still limited, and the production-readiness checklist.",
    url: "/limitations",
  },
};

export default function LimitationsPage() {
  return <LimitationsPageClient />;
}
