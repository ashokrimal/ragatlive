import type { Metadata } from "next";
import { FulfilledTrendChart } from "@/components/FulfilledTrendChart";
import { HomeFaq } from "@/components/HomeFaq";
import {
  HomeCtaBand,
  HomeHeroAndStats,
  HomeMechanism,
} from "@/components/HomeSections";
import { LiveBoard } from "@/components/LiveBoard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getFulfilledTrend, getStats, listRequests } from "@/server/db";
import { whatsappBot } from "@/server/bot-links";
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const stats = await getStats();
  const whatsapp = whatsappBot();
  const defaultStatus = stats.activeRequests > 0 ? "active" : "all";
  const [page, trend] = await Promise.all([
    listRequests({ status: defaultStatus, limit: 60, offset: 0 }),
    getFulfilledTrend(30),
  ]);
  const requests = page.requests;
  const publicRequests = requests.map(toPublicRequest);
  const spotlightRaw =
    requests.find((r) => r.status === "ACTIVE" && r.urgency === "CRITICAL") ??
    requests.find((r) => r.status === "ACTIVE");
  const spotlight = spotlightRaw ? toPublicRequest(spotlightRaw) : null;

  return (
    <div className="min-h-screen bg-paper hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <HomeHeroAndStats
          stats={stats}
          spotlight={spotlight}
          whatsappHref={whatsapp?.href}
        />
        <LiveBoard
          initialRequests={publicRequests}
          initialStats={stats}
          initialTotal={page.total}
        />
        <FulfilledTrendChart data={trend} />
        <HomeMechanism whatsappHref={whatsapp?.href} />
        <HomeFaq />
        <HomeCtaBand />
      </main>
      <SiteFooter />
    </div>
  );
}
