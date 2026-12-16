import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";

import { LimitationsPageClient } from "@/components/LimitationsPageClient";

export const metadata: Metadata = pageMetadata({
  title: "What works and what is limited",
  description:
    "A plain-language list of what RagatLive can do today, what is limited, what is not ready, and what to do in an emergency instead.",
  path: "/limitations",
});

export default function LimitationsPage() {
  return <LimitationsPageClient />;
}
