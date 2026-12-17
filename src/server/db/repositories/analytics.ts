import { getPool, ready } from "../client";
import {
  memGetAnalytics,
  memGetAnalyticsBreakdowns,
  memGetDonorRegistrationTrend,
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

function filterParams(filter: AnalyticsFilter): [string | null, string | null, string | null] {
  return [filter.from || null, filter.to || null, filter.district || null];
}

/** Anonymous totals only. No phone number, name, note or message body. */
export async function getAnalyticsSummary(
  filter: AnalyticsFilter = {},
): Promise<AnalyticsSummary> {
  if (!(await ready())) return memGetAnalytics(filter);

  const [{ rows: requestRows }, { rows: donorRows }] = await Promise.all([
    getPool().query<{
      total: string;
      active: string;
      fulfilled: string;
      expired: string;
      cancelled: string;
      arranged: string;
      not_arranged: string;
      average_minutes: string | null;
    }>(
      `SELECT
         count(*)::text AS total,
         count(*) FILTER (WHERE status = 'ACTIVE' AND expires_at > now())::text AS active,
         count(*) FILTER (WHERE status = 'FULFILLED')::text AS fulfilled,
         count(*) FILTER (
           WHERE status = 'EXPIRED' OR (status = 'ACTIVE' AND expires_at <= now())
         )::text AS expired,
         count(*) FILTER (WHERE status = 'CANCELLED')::text AS cancelled,
         count(*) FILTER (WHERE outcome = 'ARRANGED')::text AS arranged,
         count(*) FILTER (WHERE outcome = 'NOT_ARRANGED')::text AS not_arranged,
         (
           avg(EXTRACT(EPOCH FROM (fulfilled_at - created_at)) / 60)
             FILTER (WHERE fulfilled_at IS NOT NULL)
         )::text AS average_minutes
       FROM blood_requests
       WHERE ($1::date IS NULL OR created_at >= $1::date)
         AND ($2::date IS NULL OR created_at < $2::date + interval '1 day')
         AND ($3::text IS NULL OR district = $3)`,
      filterParams(filter),
    ),
    getPool().query<{
      total: string;
      available: string;
      donations: string;
    }>(
      `SELECT
         count(*)::text AS total,
         count(*) FILTER (WHERE is_available)::text AS available,
         coalesce(sum(donation_count), 0)::text AS donations
       FROM donors
       WHERE ($1::date IS NULL OR created_at >= $1::date)
         AND ($2::date IS NULL OR created_at < $2::date + interval '1 day')
         AND ($3::text IS NULL OR district = $3)`,
      filterParams(filter),
    ),
  ]);

  const requests = requestRows[0];
  const donors = donorRows[0];
  const average = requests?.average_minutes
    ? Number(requests.average_minutes)
    : null;

  return {
    requests: {
      total: Number(requests?.total ?? 0),
      active: Number(requests?.active ?? 0),
      fulfilled: Number(requests?.fulfilled ?? 0),
      expired: Number(requests?.expired ?? 0),
      cancelled: Number(requests?.cancelled ?? 0),
    },
    outcomes: {
      arranged: Number(requests?.arranged ?? 0),
      notArranged: Number(requests?.not_arranged ?? 0),
    },
    donors: {
      total: Number(donors?.total ?? 0),
      available: Number(donors?.available ?? 0),
      donations: Number(donors?.donations ?? 0),
    },
    averageFulfillmentMinutes:
      average === null || !Number.isFinite(average) ? null : Math.round(average),
  };
}

async function groupedCounts(
  column: "district" | "blood_group" | "urgency",
  filter: AnalyticsFilter,
): Promise<AnalyticsBreakdown[]> {
  const { rows } = await getPool().query<{ name: string; count: string }>(
    `SELECT ${column} AS name, count(*)::text AS count
       FROM blood_requests
      WHERE ($1::date IS NULL OR created_at >= $1::date)
        AND ($2::date IS NULL OR created_at < $2::date + interval '1 day')
        AND ($3::text IS NULL OR district = $3)
      GROUP BY ${column}
      ORDER BY count(*) DESC, name ASC
      LIMIT 20`,
    filterParams(filter),
  );
  return rows.map((row) => ({
    name: row.name,
    count: Number(row.count ?? 0),
  }));
}

export async function getAnalyticsBreakdowns(
  filter: AnalyticsFilter = {},
): Promise<AnalyticsBreakdowns> {
  if (!(await ready())) return memGetAnalyticsBreakdowns(filter);

  const [byDistrict, byBloodGroup, byUrgency] = await Promise.all([
    groupedCounts("district", filter),
    groupedCounts("blood_group", filter),
    groupedCounts("urgency", filter),
  ]);

  return { byDistrict, byBloodGroup, byUrgency };
}

/** Donor registrations per UTC day, with zero-filled days. */
export async function getDonorRegistrationTrend(
  days = 30,
  filter: AnalyticsFilter = {},
): Promise<DonorTrendPoint[]> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  if (!(await ready())) return memGetDonorRegistrationTrend(safeDays, filter);

  const { rows } = await getPool().query<{ day: string; count: string }>(
    `WITH series AS (
       SELECT generate_series(
         (CURRENT_DATE - ($1::integer - 1) * interval '1 day')::date,
         CURRENT_DATE,
         interval '1 day'
       )::date AS day
     )
     SELECT to_char(s.day, 'YYYY-MM-DD') AS day,
            count(d.id)::text AS count
       FROM series s
       LEFT JOIN donors d
         ON (d.created_at AT TIME ZONE 'UTC')::date = s.day
        AND ($2::date IS NULL OR d.created_at >= $2::date)
        AND ($3::date IS NULL OR d.created_at < $3::date + interval '1 day')
        AND ($4::text IS NULL OR d.district = $4)
      GROUP BY s.day
      ORDER BY s.day ASC`,
    [safeDays, ...filterParams(filter)],
  );

  return rows.map((row) => ({
    date: row.day,
    count: Number(row.count ?? 0),
  }));
}
