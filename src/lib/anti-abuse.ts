import type { BloodGroup, BloodRequest } from "./types";

/**
 * Request-verification guards shared by the web form and the WhatsApp bot.
 *
 * RagatLive is zero-login, so a phone number is the only identity a requester
 * has, and every guard here is keyed on it. These do not replace the WhatsApp
 * confirmation that keeps a new web request private — they stop the cheap
 * abuse that arrives before a human ever reads the request.
 */

/** Hidden form field a person never sees, and therefore never fills in. */
export const HONEYPOT_FIELD = "website";

/**
 * How long after posting a request an identical one from the same number still
 * counts as a duplicate. Short on purpose: a family that genuinely needs a
 * second unit posts a new request later, or raises the units on the live one.
 */
export const DUPLICATE_REQUEST_WINDOW_MS = 30 * 60_000;

export interface DuplicateCandidate {
  phone: string;
  bloodGroup: BloodGroup;
  district: string;
}

/** True when the hidden field arrived with something in it: a bot, not a person. */
export function honeypotTripped(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * The same number asking for the same blood group in the same district while
 * its earlier request is still live is a duplicate, not new demand. Matches the
 * SQL in `findRecentDuplicateRequest` row for row.
 */
export function isDuplicateRequest(
  existing: BloodRequest,
  candidate: DuplicateCandidate,
  now: number = Date.now(),
  windowMs: number = DUPLICATE_REQUEST_WINDOW_MS,
): boolean {
  const samePhone =
    existing.contactPhone === candidate.phone ||
    existing.requesterWaId === candidate.phone;
  if (!samePhone || existing.status !== "ACTIVE") return false;
  if (existing.bloodGroup !== candidate.bloodGroup) return false;
  if (
    existing.district.trim().toLowerCase() !==
    candidate.district.trim().toLowerCase()
  ) {
    return false;
  }

  const createdAt = Date.parse(existing.createdAt);
  const expiresAt = Date.parse(existing.expiresAt);
  if (!Number.isFinite(createdAt) || !Number.isFinite(expiresAt)) return false;
  return now < expiresAt && now - createdAt < windowMs;
}

/** One sentence a requester can act on, naming the request they already have. */
export function duplicateRequestMessage(existing: BloodRequest): string {
  return `This number already posted an active ${existing.bloodGroup} request for ${existing.district} (code ${existing.shortCode}). Fulfil or cancel that request before posting another.`;
}
