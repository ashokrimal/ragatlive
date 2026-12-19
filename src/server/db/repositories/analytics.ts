import { getPool, ready } from "../client";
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

function filterParams(filter: AnalyticsFilter): [string | null, string | null, string | null] {
  return [filter.from || null, filter.to || null, filter.district || null];
}

/** Anonymous totals only. No phone number, name, note or message body. */
export async function getAnalyticsSummary(
  filter: AnalyticsFilter = {},
): Promise<AnalyticsSummary> {
  if (!(await ready())) return memGetAnalytics(filter);

  const [
    { rows: requestRows },
    { rows: donorRows },
    { rows: responseRows },
    { rows: offerRows },
  ] = await Promise.all([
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
    getPool().query<{
      requests_with_offer: string;
      average_minutes: string | null;
      median_minutes: string | null;
      p90_minutes: string | null;
      within_30: string;
    }>(
      `SELECT
         count(*)::text AS requests_with_offer,
         avg(
           EXTRACT(EPOCH FROM (o.first_offer - br.created_at)) / 60
         )::text AS average_minutes,
         percentile_cont(0.5) WITHIN GROUP (
           ORDER BY EXTRACT(EPOCH FROM (o.first_offer - br.created_at)) / 60
         )::text AS median_minutes,
         percentile_cont(0.9) WITHIN GROUP (
           ORDER BY EXTRACT(EPOCH FROM (o.first_offer - br.created_at)) / 60
         )::text AS p90_minutes,
         count(*) FILTER (
           WHERE o.first_offer - br.created_at <= interval '30 minutes'
         )::text AS within_30
       FROM blood_requests br
       JOIN LATERAL (
         SELECT min(d.created_at) AS first_offer
           FROM donor_offers d
          WHERE d.request_id = br.id
       ) o ON o.first_offer IS NOT NULL
       WHERE ($1::date IS NULL OR br.created_at >= $1::date)
         AND ($2::date IS NULL OR br.created_at < $2::date + interval '1 day')
         AND ($3::text IS NULL OR br.district = $3)`,
      filterParams(filter),
    ),
    getPool().query<{ total: string }>(
      `SELECT count(*)::text AS total
         FROM donor_offers d
         JOIN blood_requests br ON br.id = d.request_id
        WHERE ($1::date IS NULL OR br.created_at >= $1::date)
          AND ($2::date IS NULL OR br.created_at < $2::date + interval '1 day')
          AND ($3::text IS NULL OR br.district = $3)`,
      filterParams(filter),
    ),
  ]);

  const requests = requestRows[0];
  const donors = donorRows[0];
  const responses = responseRows[0];
  const average = requests?.average_minutes
    ? Number(requests.average_minutes)
    : null;
  const averageResponse = responses?.average_minutes
    ? Number(responses.average_minutes)
    : null;
  const medianResponse = responses?.median_minutes
    ? Number(responses.median_minutes)
    : null;
  const p90Response = responses?.p90_minutes
    ? Number(responses.p90_minutes)
    : null;
  const withOffer = Number(responses?.requests_with_offer ?? 0);
  const totalOffers = Number(offerRows[0]?.total ?? 0);
  const totalRequests = Number(requests?.total ?? 0);
  const within30 = Number(responses?.within_30 ?? 0);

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

  async function grouped(column: "urgency" | "district"): Promise<ImpactBreakdown[]> {
    const { rows } = await getPool().query<{
      name: string;
      requests: string;
      fulfilled: string;
      requests_with_offer: string;
      median_minutes: string | null;
      p90_minutes: string | null;
      average_offers: string | null;
    }>(
      `SELECT br.${column} AS name,
              count(*)::text AS requests,
              count(*) FILTER (WHERE br.status = 'FULFILLED')::text AS fulfilled,
              count(o.first_offer)::text AS requests_with_offer,
              percentile_cont(0.5) WITHIN GROUP (
                ORDER BY EXTRACT(EPOCH FROM (o.first_offer - br.created_at)) / 60
              ) FILTER (WHERE o.first_offer IS NOT NULL)::text AS median_minutes,
              percentile_cont(0.9) WITHIN GROUP (
                ORDER BY EXTRACT(EPOCH FROM (o.first_offer - br.created_at)) / 60
              ) FILTER (WHERE o.first_offer IS NOT NULL)::text AS p90_minutes,
              coalesce(avg(o.offer_count), 0)::text AS average_offers
         FROM blood_requests br
         LEFT JOIN LATERAL (
           SELECT min(d.created_at) AS first_offer, count(*)::int AS offer_count
             FROM donor_offers d
            WHERE d.request_id = br.id
         ) o ON true
        WHERE ($1::date IS NULL OR br.created_at >= $1::date)
          AND ($2::date IS NULL OR br.created_at < $2::date + interval '1 day')
          AND ($3::text IS NULL OR br.district = $3)
        GROUP BY br.${column}
        ORDER BY count(*) DESC, br.${column} ASC
        LIMIT 20`,
      filterParams(filter),
    );

    return rows.map((row) => {
      const requests = Number(row.requests ?? 0);
      const fulfilled = Number(row.fulfilled ?? 0);
      const median = row.median_minutes ? Number(row.median_minutes) : null;
      const p90 = row.p90_minutes ? Number(row.p90_minutes) : null;
      const averageOffers = row.average_offers ? Number(row.average_offers) : 0;
      return {
        name: row.name,
        requests,
        fulfilled,
        fulfilledSharePercent:
          requests > 0 ? Math.round((fulfilled / requests) * 100) : null,
        requestsWithOffer: Number(row.requests_with_offer ?? 0),
        medianMinutesToFirstOffer:
          median === null || !Number.isFinite(median) ? null : Math.round(median),
        p90MinutesToFirstOffer:
          p90 === null || !Number.isFinite(p90) ? null : Math.round(p90),
        offersPerRequest:
          requests > 0 ? Math.round(averageOffers * 100) / 100 : null,
      };
    });
  }

  const [byUrgency, byDistrict] = await Promise.all([
    grouped("urgency"),
    grouped("district"),
  ]);
  return { byUrgency, byDistrict };
}
