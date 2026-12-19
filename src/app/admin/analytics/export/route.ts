import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import {
  getAnalyticsBreakdowns,
  getAnalyticsSummary,
  type AnalyticsBreakdown,
} from "@/server/db";

export const dynamic = "force-dynamic";

function validDay(value: string | null): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function section(title: string, rows: Array<[string, string | number]>): string[] {
  return [csvCell(title), "Name,Count", ...rows.map(([name, count]) => `${csvCell(name)},${count}`), ""];
}

function breakdownRows(items: AnalyticsBreakdown[]): Array<[string, number]> {
  return items.map((item) => [item.name, item.count]);
}

import { isAdminAuthorized } from "@/server/auth/admin";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!isAdminAuthorized(request)) {
    return new Response("Not found", { status: 404 });
  }

  const district = url.searchParams.get("district");
  const filter = {
    from: validDay(url.searchParams.get("from")),
    to: validDay(url.searchParams.get("to")),
    district: DISTRICTS.some((d) => d.name === district) ? district ?? undefined : undefined,
  };

  const [summary, breakdowns] = await Promise.all([
    getAnalyticsSummary(filter),
    getAnalyticsBreakdowns(filter),
  ]);

  const lines = [
    "RagatLive analytics export",
    `From,${filter.from ?? "all"}`,
    `To,${filter.to ?? "all"}`,
    `District,${csvCell(filter.district ?? "all")}`,
    "",
    "Metric,Value",
    `Requests created,${summary.requests.total}`,
    `Requests active,${summary.requests.active}`,
    `Requests fulfilled,${summary.requests.fulfilled}`,
    `Requests expired,${summary.requests.expired}`,
    `Requests cancelled,${summary.requests.cancelled}`,
    `Donors registered,${summary.donors.total}`,
    `Donors available,${summary.donors.available}`,
    `Donations reported,${summary.donors.donations}`,
    `Average fulfilment minutes,${summary.averageFulfillmentMinutes ?? ""}`,
    `Requests with a donor offer,${summary.responseTime.requestsWithOffer}`,
    `Average minutes to first offer,${summary.responseTime.averageMinutesToFirstOffer ?? ""}`,
    `Median minutes to first offer,${summary.responseTime.medianMinutesToFirstOffer ?? ""}`,
    `90th percentile minutes to first offer,${summary.responseTime.p90MinutesToFirstOffer ?? ""}`,
    `Offers per request,${summary.offers.perRequest ?? ""}`,
    `First offer within 30 minutes,${summary.responseTime.within30Minutes}`,
    `First offer within 30 minutes percent,${summary.responseTime.within30MinutesPercent ?? ""}`,
    "",
    ...section("Top districts", breakdownRows(breakdowns.byDistrict)),
    ...section("Blood groups", breakdownRows(breakdowns.byBloodGroup)),
    ...section("Urgency", breakdownRows(breakdowns.byUrgency)),
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ragatlive-analytics-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
