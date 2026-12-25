import { isReadyDonor } from "@/shared/blood-logic";
import { iso, ready } from "../client";
import { getPrisma } from "../prisma";
import { memGetFulfilledTrend, memGetStats } from "../memory";

export async function pingDatabase(): Promise<{
  ok: boolean;
  mode: "postgres" | "memory" | "none";
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    const pgReady = await ready();
    if (!pgReady) {
      return {
        ok: true,
        mode: "memory",
        latencyMs: Date.now() - startedAt,
      };
    }
    await getPrisma().$queryRaw`SELECT 1`;
    return {
      ok: true,
      mode: "postgres",
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      mode: "none",
      latencyMs: Date.now() - startedAt,
      error: (error as Error).message,
    };
  }
}

// --- Donor alerts ----------------------------------------------------------

export async function getStats() {
  if (!(await ready())) return memGetStats();
  const prisma = getPrisma();
  const now = new Date();
  const [
    activeRequests,
    criticalRequests,
    closedRequests,
    expiredRequests,
    fulfilledTotal,
    cancelledRequests,
    districts,
    donors,
  ] = await Promise.all([
    prisma.bloodRequest.count({
      where: { status: "ACTIVE", expiresAt: { gt: now } },
    }),
    prisma.bloodRequest.count({
      where: { status: "ACTIVE", expiresAt: { gt: now }, urgency: "CRITICAL" },
    }),
    prisma.bloodRequest.count({
      where: {
        NOT: { status: "ACTIVE", expiresAt: { gt: now } },
      },
    }),
    prisma.bloodRequest.count({
      where: {
        OR: [
          { status: "EXPIRED" },
          { status: "ACTIVE", expiresAt: { lte: now } },
        ],
      },
    }),
    prisma.bloodRequest.count({ where: { status: "FULFILLED" } }),
    prisma.bloodRequest.count({ where: { status: "CANCELLED" } }),
    prisma.bloodRequest.findMany({
      distinct: ["district"],
      select: { district: true },
    }),
    prisma.donor.findMany({
      select: { isAvailable: true, lastDonatedAt: true },
    }),
  ]);
  const donorRows = donors.map((donor) => ({
    isAvailable: donor.isAvailable,
    lastDonatedAt: donor.lastDonatedAt ? iso(donor.lastDonatedAt) : null,
  }));
  return {
    activeRequests,
    criticalRequests,
    closedRequests,
    expiredRequests,
    donors: donorRows.length,
    availableDonors: donorRows.filter((donor) => isReadyDonor(donor)).length,
    districtsCovered: districts.length,
    fulfilledTotal,
    cancelledRequests,
  };
}

export interface FulfilledTrendPoint {
  date: string;
  count: number;
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatDay(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export async function getFulfilledTrend(
  days = 30,
  filter: { from?: string; to?: string; district?: string } = {},
): Promise<FulfilledTrendPoint[]> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  if (!(await ready())) return memGetFulfilledTrend(safeDays, filter);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - (safeDays - 1));

  const createdAt: { gte?: Date; lt?: Date } = {};
  if (filter.from) createdAt.gte = parseDate(filter.from);
  if (filter.to) {
    const to = parseDate(filter.to);
    to.setUTCDate(to.getUTCDate() + 1);
    createdAt.lt = to;
  }

  const rows = await getPrisma().bloodRequest.findMany({
    where: {
      status: "FULFILLED",
      fulfilledAt: { not: null, gte: start },
      ...(Object.keys(createdAt).length > 0 ? { createdAt } : {}),
      ...(filter.district ? { district: filter.district } : {}),
    },
    select: { fulfilledAt: true },
  });

  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!row.fulfilledAt) continue;
    const day = formatDay(row.fulfilledAt);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }

  const points: FulfilledTrendPoint[] = [];
  for (let i = 0; i < safeDays; i++) {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + i);
    const key = formatDay(day);
    points.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return points;
}
