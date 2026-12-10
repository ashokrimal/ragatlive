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
import { toPublicRequest } from "@/shared/serialize";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [page, stats, trend] = await Promise.all([
    listRequests({ status: "active", limit: 60, offset: 0 }),
    getStats(),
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
        <HomeHeroAndStats stats={stats} spotlight={spotlight} />
        <FulfilledTrendChart data={trend} />
        <LiveBoard
          initialRequests={publicRequests}
          initialStats={stats}
          initialTotal={page.total}
        />
        <HomeMechanism />
        <HomeFaq />
        <HomeCtaBand />
      </main>
      <SiteFooter />
    </div>
  );
}
