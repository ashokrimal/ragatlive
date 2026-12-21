import type { Prisma } from "@/generated/prisma/client";
import { ready } from "../client";
import { getPrisma } from "../prisma";
import {
  memGetAnalytics,
  memGetAnalyticsBreakdowns,
  memGetDonorRegistrationTrend,
  memGetImpactBreakdowns,
} from "../memory";

export interface AnalyticsSummary {
  requests: {
    total: number;
    active: number;
    fulfilled: number;
    expired: number;
    cancelled: number;
  };
  donors: {
    total: number;
    available: number;
    /** Self-reported donations; one donation can help more than one patient. */
    donations: number;
  };
  /** Mean minutes from posting to a FULFILLED status. Null when none exist. */
  averageFulfillmentMinutes: number | null;
  /** Anonymous time from posting to the first donor offer. */
  responseTime: {
    requestsWithOffer: number;
    averageMinutesToFirstOffer: number | null;
    medianMinutesToFirstOffer: number | null;
    p90MinutesToFirstOffer: number | null;
    within30Minutes: number;
    /** Percent of requests with an offer that got it within 30 minutes. */
    within30MinutesPercent: number | null;
  };
  /** Donor offers received across the filtered requests. */
  offers: {
    total: number;
    perRequest: number | null;
  };
  /** Donation outcomes recorded after a request closes. */
  outcomes: { arranged: number; notArranged: number };
}

export interface AnalyticsBreakdown {
  name: string;
  count: number;
}

export interface AnalyticsBreakdowns {
  byDistrict: AnalyticsBreakdown[];
  byBloodGroup: AnalyticsBreakdown[];
  byUrgency: AnalyticsBreakdown[];
}

export interface DonorTrendPoint {
  date: string;
  count: number;
}

/** Optional filters. Dates are YYYY-MM-DD and include the whole day. */
export interface AnalyticsFilter {
  from?: string;
  to?: string;
  district?: string;
}

function dateRange(filter: AnalyticsFilter): Prisma.DateTimeFilter | undefined {
  const range: { gte?: Date; lt?: Date } = {};
  if (filter.from) {
    range.gte = new Date(`${filter.from}T00:00:00.000Z`);
  }
  if (filter.to) {
    const end = new Date(`${filter.to}T00:00:00.000Z`);
    end.setUTCDate(end.getUTCDate() + 1);
    range.lt = end;
  }
  return range.gte || range.lt ? range : undefined;
}

function requestWhere(filter: AnalyticsFilter): Prisma.BloodRequestWhereInput {
  const where: Prisma.BloodRequestWhereInput = {};
  const createdAt = dateRange(filter);
  if (createdAt) where.createdAt = createdAt;
  if (filter.district) where.district = filter.district;
  return where;
}

function donorWhere(filter: AnalyticsFilter): Prisma.DonorWhereInput {
  const where: Prisma.DonorWhereInput = {};
  const createdAt = dateRange(filter);
  if (createdAt) where.createdAt = createdAt;
  if (filter.district) where.district = filter.district;
  return where;
}

function percentile(sorted: number[], p: number): number {
  const rank = p * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

function minutesBetween(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / 60000;
}

interface OfferStat {
  firstOfferAt: Date;
  count: number;
}

async function offersByRequest(
  requestIds: string[],
): Promise<Map<string, OfferStat>> {
  const map = new Map<string, OfferStat>();
  if (requestIds.length === 0) return map;
  const rows = await getPrisma().donorOffer.groupBy({
    by: ["requestId"],
    where: { requestId: { in: requestIds } },
    _min: { createdAt: true },
    _count: { _all: true },
  });
  for (const row of rows) {
    if (row._min.createdAt) {
      map.set(row.requestId, {
        firstOfferAt: row._min.createdAt,
        count: row._count._all,
      });
    }
  }
  return map;
}

/** Anonymous totals only. No phone number, name, note or message body. */
export async function getAnalyticsSummary(
  filter: AnalyticsFilter = {},
): Promise<AnalyticsSummary> {
  if (!(await ready())) return memGetAnalytics(filter);
  const prisma = getPrisma();
  const where = requestWhere(filter);
  const donorFilter = donorWhere(filter);

  const [requestRows, donorTotal, donorAvailable, donorAggregate] =
    await Promise.all([
      prisma.bloodRequest.findMany({
        where,
        select: {
          id: true,
          status: true,
          outcome: true,
          createdAt: true,
          fulfilledAt: true,
          expiresAt: true,
        },
      }),
      prisma.donor.count({ where: donorFilter }),
      prisma.donor.count({ where: { ...donorFilter, isAvailable: true } }),
      prisma.donor.aggregate({
        where: donorFilter,
        _sum: { donationCount: true },
      }),
    ]);

  // Load the offers for the filtered requests by id.
  const offerMap = await offersByRequest(requestRows.map((row) => row.id));

  const now = new Date();
  let active = 0;
  let fulfilled = 0;
  let expired = 0;
  let cancelled = 0;
  let arranged = 0;
  let notArranged = 0;
  let totalOffers = 0;
  const fulfillmentMinutes: number[] = [];
  const responseMinutes: number[] = [];

  for (const row of requestRows) {
    if (row.status === "ACTIVE" && row.expiresAt > now) active++;
    if (row.status === "FULFILLED") fulfilled++;
    if (
      row.status === "EXPIRED" ||
      (row.status === "ACTIVE" && row.expiresAt <= now)
    ) {
      expired++;
    }
    if (row.status === "CANCELLED") cancelled++;
    if (row.outcome === "ARRANGED") arranged++;
    if (row.outcome === "NOT_ARRANGED") notArranged++;
    if (row.fulfilledAt) {
      fulfillmentMinutes.push(minutesBetween(row.createdAt, row.fulfilledAt));
    }
    const offer = offerMap.get(row.id);
    if (offer) {
      totalOffers += offer.count;
      responseMinutes.push(minutesBetween(row.createdAt, offer.firstOfferAt));
    }
  }

  const average =
    fulfillmentMinutes.length > 0
      ? fulfillmentMinutes.reduce((sum, value) => sum + value, 0) /
        fulfillmentMinutes.length
      : null;
  const withOffer = responseMinutes.length;
  const sortedResponse = [...responseMinutes].sort((a, b) => a - b);
  const averageResponse =
    withOffer > 0
      ? sortedResponse.reduce((sum, value) => sum + value, 0) / withOffer
      : null;
  const medianResponse =
    withOffer > 0 ? percentile(sortedResponse, 0.5) : null;
  const p90Response = withOffer > 0 ? percentile(sortedResponse, 0.9) : null;
  const within30 = responseMinutes.filter((value) => value <= 30).length;
  const totalRequests = requestRows.length;

  return {
    requests: {
      total: totalRequests,
      active,
      fulfilled,
      expired,
      cancelled,
    },
    outcomes: { arranged, notArranged },
    donors: {
      total: donorTotal,
      available: donorAvailable,
      donations: donorAggregate._sum.donationCount ?? 0,
    },
    averageFulfillmentMinutes:
      average === null || !Number.isFinite(average) ? null : Math.round(average),
    responseTime: {
      requestsWithOffer: withOffer,
      averageMinutesToFirstOffer:
        averageResponse === null || !Number.isFinite(averageResponse)
          ? null
          : Math.round(averageResponse),
      medianMinutesToFirstOffer:
        medianResponse === null || !Number.isFinite(medianResponse)
          ? null
          : Math.round(medianResponse),
      p90MinutesToFirstOffer:
        p90Response === null || !Number.isFinite(p90Response)
          ? null
          : Math.round(p90Response),
      within30Minutes: within30,
      within30MinutesPercent:
        withOffer > 0 ? Math.round((within30 / withOffer) * 100) : null,
    },
    offers: {
      total: totalOffers,
      perRequest:
        totalRequests > 0
          ? Math.round((totalOffers / totalRequests) * 100) / 100
          : null,
    },
  };
}

type BreakdownColumn = "district" | "bloodGroup" | "urgency";

function countBy(
  rows: Array<Record<BreakdownColumn, string>>,
  column: BreakdownColumn,
): AnalyticsBreakdown[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const name = row[column];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    })
    .slice(0, 20);
}

export async function getAnalyticsBreakdowns(
  filter: AnalyticsFilter = {},
): Promise<AnalyticsBreakdowns> {
  if (!(await ready())) return memGetAnalyticsBreakdowns(filter);
  const rows = await getPrisma().bloodRequest.findMany({
    where: requestWhere(filter),
    select: { district: true, bloodGroup: true, urgency: true },
  });
  return {
    byDistrict: countBy(rows, "district"),
    byBloodGroup: countBy(rows, "bloodGroup"),
    byUrgency: countBy(rows, "urgency"),
  };
}

/** Donor registrations per UTC day, with zero-filled days. */
export async function getDonorRegistrationTrend(
  days = 30,
  filter: AnalyticsFilter = {},
): Promise<DonorTrendPoint[]> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  if (!(await ready())) return memGetDonorRegistrationTrend(safeDays, filter);

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const start = new Date(todayUtc);
  start.setUTCDate(start.getUTCDate() - (safeDays - 1));

  const donors = await getPrisma().donor.findMany({
    where: donorWhere(filter),
    select: { createdAt: true },
  });
  const counts = new Map<string, number>();
  for (const donor of donors) {
    const day = donor.createdAt.toISOString().slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const points: DonorTrendPoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + i);
    const key = day.toISOString().slice(0, 10);
    points.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return points;
}

export interface ImpactBreakdown {
  name: string;
  requests: number;
  fulfilled: number;
  fulfilledSharePercent: number | null;
  requestsWithOffer: number;
  medianMinutesToFirstOffer: number | null;
  p90MinutesToFirstOffer: number | null;
  offersPerRequest: number | null;
}

export interface ImpactBreakdowns {
  byUrgency: ImpactBreakdown[];
  byDistrict: ImpactBreakdown[];
}

export async function getImpactBreakdowns(
  filter: AnalyticsFilter = {},
): Promise<ImpactBreakdowns> {
  if (!(await ready())) return memGetImpactBreakdowns(filter);
  const requests = await getPrisma().bloodRequest.findMany({
    where: requestWhere(filter),
    select: {
      id: true,
      urgency: true,
      district: true,
      status: true,
      createdAt: true,
    },
  });
  const offerMap = await offersByRequest(requests.map((row) => row.id));

  function grouped(column: "urgency" | "district"): ImpactBreakdown[] {
    const groups = new Map<
      string,
      {
        requests: number;
        fulfilled: number;
        offers: number;
        offerCounts: number[];
        responseMinutes: number[];
      }
    >();
    for (const row of requests) {
      const name = row[column];
      let group = groups.get(name);
      if (!group) {
        group = {
          requests: 0,
          fulfilled: 0,
          offers: 0,
          offerCounts: [],
          responseMinutes: [],
        };
        groups.set(name, group);
      }
      group.requests++;
      if (row.status === "FULFILLED") group.fulfilled++;
      const offer = offerMap.get(row.id);
      if (offer) {
        group.offers++;
        group.offerCounts.push(offer.count);
        group.responseMinutes.push(
          minutesBetween(row.createdAt, offer.firstOfferAt),
        );
      } else {
        group.offerCounts.push(0);
      }
    }
    return [...groups.entries()]
      .map(([name, group]) => {
        const sorted = [...group.responseMinutes].sort((a, b) => a - b);
        const median =
          sorted.length > 0 ? percentile(sorted, 0.5) : null;
        const p90 = sorted.length > 0 ? percentile(sorted, 0.9) : null;
        const averageOffers =
          group.offerCounts.length > 0
            ? group.offerCounts.reduce((sum, value) => sum + value, 0) /
              group.offerCounts.length
            : 0;
        return {
          name,
          requests: group.requests,
          fulfilled: group.fulfilled,
          fulfilledSharePercent:
            group.requests > 0
              ? Math.round((group.fulfilled / group.requests) * 100)
              : null,
          requestsWithOffer: group.offers,
          medianMinutesToFirstOffer:
            median === null || !Number.isFinite(median)
              ? null
              : Math.round(median),
          p90MinutesToFirstOffer:
            p90 === null || !Number.isFinite(p90) ? null : Math.round(p90),
          offersPerRequest:
            group.requests > 0
              ? Math.round(averageOffers * 100) / 100
              : null,
        };
      })
      .sort((a, b) => {
        if (b.requests !== a.requests) return b.requests - a.requests;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      })
      .slice(0, 20);
  }

  return {
    byUrgency: grouped("urgency"),
    byDistrict: grouped("district"),
  };
}
