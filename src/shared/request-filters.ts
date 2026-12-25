/**
 * Vocabulary for the public request list.
 *
 * The board used to load every row and filter it in the browser. These filters
 * are parsed once on the server, so the SQL query only reads the rows it
 * returns — and the client only downloads one page at a time.
 */
import {
  BLOOD_GROUPS,
  REQUEST_STATUSES,
  URGENCIES,
  type BloodGroup,
  type RequestStatus,
  type Urgency,
} from "@/shared/types";

export const DEFAULT_PAGE_SIZE = 60;
export const MAX_PAGE_SIZE = 200;

/** Board tabs: one per status, all closed requests, or both. */
export type BoardTab =
  | "active"
  | "fulfilled"
  | "expired"
  | "cancelled"
  | "closed"
  | "all";
export type StatusFilter = BoardTab | RequestStatus;

export interface RequestFilters {
  status: StatusFilter;
  district?: string;
  bloodGroup?: BloodGroup;
  urgency?: Urgency;
  limit: number;
  offset: number;
}

export const DEFAULT_FILTERS: RequestFilters = {
  status: "all",
  limit: DEFAULT_PAGE_SIZE,
  offset: 0,
};

function integer(value: string | null, fallback: number): number {
  if (value === null || value.trim() === "") return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseStatus(value: string | null): StatusFilter {
  const raw = (value ?? "").trim();
  if (!raw) return "all";
  if (
    raw === "active" ||
    raw === "fulfilled" ||
    raw === "expired" ||
    raw === "cancelled" ||
    raw === "closed" ||
    raw === "all" ||
    raw.toUpperCase() === "ACTIVE"
  ) {
    if (raw.toUpperCase() === "ACTIVE") return "active";
    return raw as BoardTab;
  }
  const lower = raw.toLowerCase();
  const upper = raw.toUpperCase();
  return (REQUEST_STATUSES as readonly string[]).includes(upper)
    ? (upper as RequestStatus)
    : "all";
}

function parseText(value: string | null): string | undefined {
  const trimmed = (value ?? "").trim();
  if (!trimmed || trimmed.toLowerCase() === "all") return undefined;
  return trimmed.slice(0, 100);
}

function parseBloodGroup(value: string | null): BloodGroup | undefined {
  const normalized = (value ?? "").trim().toUpperCase().replace(/\s+/g, "");
  return BLOOD_GROUPS.find((group) => group === normalized);
}

function parseUrgency(value: string | null): Urgency | undefined {
  const normalized = (value ?? "").trim().toUpperCase();
  return URGENCIES.find((urgency) => urgency === normalized);
}

/**
 * Parse `?status=&district=&bloodGroup=&urgency=&limit=&offset=`. Values that
 * do not make sense are ignored rather than rejected: a stale or hand-edited
 * URL still renders the board instead of a 400.
 */
export function parseRequestFilters(params: URLSearchParams): RequestFilters {
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, integer(params.get("limit"), DEFAULT_PAGE_SIZE)),
  );
  const offset = Math.max(0, integer(params.get("offset"), 0));

  return {
    status: parseStatus(params.get("status")),
    district: parseText(params.get("district")),
    bloodGroup: parseBloodGroup(params.get("bloodGroup")),
    urgency: parseUrgency(params.get("urgency")),
    limit,
    offset,
  };
}

/**
 * Effective status at read time. A request is only ACTIVE inside its 24-hour
 * TTL; past that it reads as EXPIRED even before the cron sweep stamps the row,
 * so no read has to write (and its contact number is hidden immediately).
 */
export function resolveRequestStatus(
  status: RequestStatus,
  expiresAt: string | Date,
  now = Date.now(),
): RequestStatus {
  if (status !== "ACTIVE") return status;
  const expires =
    expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  return Number.isFinite(expires) && expires <= now ? "EXPIRED" : status;
}
