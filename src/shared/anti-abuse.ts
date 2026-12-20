import type { BloodGroup, BloodRequest } from "@/shared/types";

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
  hospitalName: string;
  /** Optional patient name. When both sides name a different patient, the
   *  requests are for different people and are not duplicates. */
  patientName?: string | null;
}

/**
 * Compare names the way a person types them, not the way they are stored:
 * lower-case, punctuation as a space, runs of spaces collapsed. The SQL in
 * `findRecentDuplicateRequest` applies the same rule with regexp_replace.
 */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * "Manmohan" and "Manmohan Cardiothoracic Centre" are the same hospital a
 * minute apart. Short fragments are ignored, otherwise a two-letter name would
 * match everything.
 */
export function sameHospital(a: string, b: string): boolean {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (left.length < 5 || right.length < 5) return false;
  return left.includes(right) || right.includes(left);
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
  const sameDistrict =
    existing.district.trim().toLowerCase() ===
    candidate.district.trim().toLowerCase();
  // A family that corrects the district, or types the hospital a little
  // differently, is still posting the same need, not new demand.
  if (!sameDistrict && !sameHospital(existing.hospitalName, candidate.hospitalName)) {
    return false;
  }

  // Two requests that name different patients are for different people, even
  // from the same number and hospital. Only treat them as duplicates when the
  // patient is the same or at least one side left the name blank.
  const existingPatient = existing.patientName?.trim().toLowerCase();
  const candidatePatient = candidate.patientName?.trim().toLowerCase();
  if (existingPatient && candidatePatient && existingPatient !== candidatePatient) {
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
