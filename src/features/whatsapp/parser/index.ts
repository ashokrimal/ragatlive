import {
  allHospitals,
  getActiveCountryPack,
  phonePatternSource,
} from "@/data/countries";

import type { BloodGroup, Urgency } from "@/shared/types";
import { normalizePhone } from "@/shared/utils";

import type { ParsedMessage } from "./schema";
export type { ParsedMessage } from "./schema";

const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
const ALL_HOSPITALS = allHospitals(COUNTRY);

export type MessageIntent = ParsedMessage["intent"];

const REQUEST_TRIGGERS =
  /(chahiyo|chahincha|chahinchha|chahiye|chahin|need(ed)?|required?|lagyo|lagchha|emergency|icu|surgery|operation|accident|\b(unit|pint|bag|pack)s?\b|चाहियो|चाहिन्छ|आवश्यक|अपरेशन|दुर्घटना|युनिट|पिन्ट)/i;

const DONOR_TRIGGERS =
  /(\bdonor\b|\bdonate\b|\bregister\b|dina chahanchu|dina chahanchhu|रक्तदाता|रक्तदान|दान गर्न)/i;

const FULFILLED_TRIGGERS =
  /(\bdone\b|\bfound\b|\bfulfilled\b|\bcomplete(d)?\b|\bclosed\b|\bcancel(led)?\b|mili(sakyo)?|milayo|bhetiyo|bheteko|bhayo|payo|सकियो|मिल्यो|भेटियो|भयो|रद्द)/i;

const STATUS_TRIGGERS = /(\bstatus\b|k cha|k chha|khoj|स्टाटस|अवस्था)/i;

const URGENT_TRIGGERS = /(urgent|jhatpat|chhito|chito|aaja|today|turant|atih|आज|तुरुन्त|छिटो)/i;
const CRITICAL_TRIGGERS =
  /(critical|icu|emergency|accident|surgery|operation|atih|gamhhir|gambhir|गम्भीर|अपरेशन|दुर्घटना)/i;
const ROUTINE_TRIGGERS = /(normal|planned|plan|routine|scheduled|bholi|tomorrow|भोलि)/i;

const GROUP_SIGN =
  /(?:^|[^a-z])(ab|a|b|o)\s*(\+|plus|pos(?:itive)?|negative|neg|-)(?![a-z])/i;

/** A bare group token, e.g. "O ragat chahiyo" or "A blood needed". */
const BARE_GROUP = /(?:^|[^a-z])(ab|a|b|o)(?![a-z])/gi;
const GROUP_SIGN_AFTER = /^\s*(\+|plus|pos(?:itive)?|negative|neg|-)/i;
const UNIT_WORD_AFTER = /^\s*(units?|pints?|bags?|packs?)\b/i;
const BLOOD_WORD = /(blood|ragat|रगत|रक्त)/i;

type BareBloodGroup = "A" | "B" | "AB" | "O";

/** Devanagari group names, e.g. ओ नेगेटिभ -> O negative. */
const DEVANAGARI_GROUPS: Array<[RegExp, string]> = [
  [/एबी/g, "AB"],
  [/ओ/g, "O"],
  [/बी/g, "B"],
  [/ए/g, "A"],
  [/पोजिटिभ|पोजिटिब|पोजेटिभ/g, "+"],
  [/नेगेटिभ|नेगेटिब|नेगेटिव/g, "-"],
];


const NEPALI_DIGITS = "०१२३४५६७८९";

function toLatinDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(NEPALI_DIGITS.indexOf(d)));
}

/** True when a request trigger or a blood word sits close to the match. */
function nearBloodTrigger(text: string, start: number, end: number): boolean {
  const window = text.slice(Math.max(0, start - 24), end + 24);
  return REQUEST_TRIGGERS.test(window) || BLOOD_WORD.test(window);
}

/** A bare `0` typed for `O`, but only next to a sign or a blood trigger. */
function normalizeZeroGroup(text: string): string {
  return text.replace(/\b0\b/g, (match, offset: number) => {
    const after = text.slice(offset + 1, offset + 3);
    if (/^\s*[+-]/.test(after) || nearBloodTrigger(text, offset, offset + 1)) {
      return "O";
    }
    return match;
  });
}

function extractBloodGroup(text: string): {
  group: BloodGroup | null;
  signUnknown: BareBloodGroup | null;
} {
  let normalized = text;
  for (const [pattern, replacement] of DEVANAGARI_GROUPS) {
    normalized = normalized.replace(pattern, replacement);
  }
  normalized = normalizeZeroGroup(normalized);

  const match = normalized.match(GROUP_SIGN);
  if (match) {
    const letters = match[1].toUpperCase();
    const sign = match[2].toLowerCase();
    const negative = sign === "-" || sign.startsWith("neg");
    return {
      group: `${letters}${negative ? "-" : "+"}` as BloodGroup,
      signUnknown: null,
    };
  }

  // No sign: keep the bare group so the bot can ask A+ or A-.
  for (const bare of normalized.matchAll(BARE_GROUP)) {
    const token = bare[1].toUpperCase() as BareBloodGroup;
    const start = (bare.index ?? 0) + bare[0].length - bare[1].length;
    const end = start + bare[1].length;
    const rest = normalized.slice(end);
    if (GROUP_SIGN_AFTER.test(rest)) continue;
    // "a pint" / "a unit" uses the article, not the group A.
    if (token === "A" && UNIT_WORD_AFTER.test(rest)) continue;
    if (!nearBloodTrigger(normalized, start, end)) continue;
    return { group: null, signUnknown: token };
  }

  return { group: null, signUnknown: null };
}

function extractUnits(text: string): number {
  const match = text.match(
    /(\d{1,2})\s*(unit|units|pint|pints|bag|bags|pack|packs|युनिट|पिन्ट|ब्याग|बोतल)/i,
  );
  if (!match) return 1;
  return Math.min(10, Math.max(1, Number(match[1])));
}

function extractPhone(text: string): string | null {
  const pattern = new RegExp(
    `(?:\\+?${COUNTRY.phone.callingCode}[\\s-]?)?${phonePatternSource(COUNTRY)}`,
    "g",
  );
  const candidates = text.match(pattern);
  if (!candidates) return null;
  for (const candidate of candidates) {
    const normalized = normalizePhone(candidate);
    if (normalized) return normalized;
  }
  return null;
}

function extractHospital(text: string): { hospital: string | null; district?: string; city?: string } {
  const lower = text.toLowerCase();
  const known = ALL_HOSPITALS.find((h) => lower.includes(h.hospital.toLowerCase()));
  if (known) {
    return { hospital: known.hospital, district: known.district, city: known.city };
  }

  const match = text.match(
    /([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F.'-]*(?:\s+[A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F.'-]*){0,3})\s+(?:hospital|aspatal|aspataal|clinic|medical\s+college|teaching\s+hospital|अस्पताल)/i,
  );
  if (!match) return { hospital: null };

  const raw = match[1]
    .replace(/^(at|in|to|from|hospital|the)\s+/i, "")
    .trim();
  const name = raw.replace(/\b\w/g, (c) => c.toUpperCase());
  return { hospital: `${name} Hospital`.replace(/\s+Hospital\s+Hospital/i, " Hospital") };
}

function extractLocation(text: string): { district: string | null; city: string | null } {
  for (const [place, districtName] of COUNTRY.placeNames ?? []) {
    if (text.includes(place)) {
      const district = DISTRICTS.find((d) => d.name === districtName);
      return { district: districtName, city: district?.cities[0] ?? null };
    }
  }

  const cleaned = text.toLowerCase();
  const districts = [...DISTRICTS].sort((a, b) => b.name.length - a.name.length);
  for (const district of districts) {
    if (new RegExp(`\\b${escapeRegExp(district.name.toLowerCase())}\\b`).test(cleaned)) {
      return { district: district.name, city: district.cities[0] ?? null };
    }
  }

  for (const district of districts) {
    for (const city of district.cities) {
      if (new RegExp(`\\b${escapeRegExp(city.toLowerCase())}\\b`).test(cleaned)) {
        return { district: district.name, city };
      }
    }
  }

  const aliases = COUNTRY.aliases;
  for (const [alias, districtName] of Object.entries(aliases)) {
    if (new RegExp(`\\b${alias}\\b`).test(cleaned)) {
      const district = DISTRICTS.find((d) => d.name === districtName);
      return { district: districtName, city: district?.cities[0] ?? null };
    }
  }

  return { district: null, city: null };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractPatientName(text: string): string | null {
  const match = text.match(/(?:patient|bimar|birami|patient name|रोगी)\s*[:\-]?\s*([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F.\s]{1,40})/i);
  if (!match) return null;
  return match[1].split(/\d|,|\.| hospital| aspatal/i)[0].trim() || null;
}

export function parseMessage(rawInput: string): ParsedMessage {
  const raw = rawInput.trim();
  const text = toLatinDigits(raw).replace(/\s+/g, " ");

  const hasFulfilled = FULFILLED_TRIGGERS.test(text);
  const hasRequest = REQUEST_TRIGGERS.test(text);
  const hasDonor = DONOR_TRIGGERS.test(text);
  const hasStatus = STATUS_TRIGGERS.test(text);

  let intent: MessageIntent = "UNKNOWN";
  if (hasRequest) intent = "CREATE_REQUEST";
  else if (hasDonor) intent = "REGISTER_DONOR";
  else if (hasFulfilled) intent = "MARK_FULFILLED";
  else if (hasStatus) intent = "STATUS_CHECK";

  const blood = extractBloodGroup(text);
  const bloodGroup = blood.group;
  const bloodGroupSignUnknown = blood.signUnknown;
  const hospital = extractHospital(text);
  const location = extractLocation(text);

  const district = location.district ?? hospital.district ?? null;
  const city = location.city ?? hospital.city ?? null;

  let urgency: Urgency = "URGENT";
  if (CRITICAL_TRIGGERS.test(text)) urgency = "CRITICAL";
  else if (ROUTINE_TRIGGERS.test(text)) urgency = "NORMAL";
  else if (URGENT_TRIGGERS.test(text)) urgency = "URGENT";

  const missingFields: string[] = [];
  if (!bloodGroup) missingFields.push("blood_group");
  if (!district) missingFields.push("location");
  const contactPhone = extractPhone(text);
  if (!contactPhone) missingFields.push("contact_phone");

  return {
    intent,
    bloodGroup,
    bloodGroupSignUnknown,
    unitsNeeded: extractUnits(text),
    urgency,
    hospitalName: hospital.hospital,
    city,
    district,
    contactPhone,
    patientName: extractPatientName(text),
    missingFields,
    raw,
  };
}

/** Parsed fields shared by the bot's multi-turn draft state. */
export interface RequestDraft {
  bloodGroup?: BloodGroup | null;
  /** Bare group with no sign yet, e.g. "O". */
  bloodGroupSignUnknown?: "A" | "B" | "AB" | "O" | null;
  unitsNeeded?: number;
  urgency?: Urgency;
  hospitalName?: string | null;
  city?: string | null;
  district?: string | null;
  contactPhone?: string | null;
  patientName?: string | null;
}

export function mergeDraft(draft: RequestDraft, parsed: ParsedMessage): RequestDraft {
  return {
    bloodGroup: parsed.bloodGroup ?? draft.bloodGroup ?? null,
    bloodGroupSignUnknown:
      parsed.bloodGroupSignUnknown ?? draft.bloodGroupSignUnknown ?? null,
    unitsNeeded: parsed.unitsNeeded ?? draft.unitsNeeded ?? 1,
    urgency: parsed.urgency ?? draft.urgency ?? "URGENT",
    hospitalName: parsed.hospitalName ?? draft.hospitalName ?? null,
    city: parsed.city ?? draft.city ?? null,
    district: parsed.district ?? draft.district ?? null,
    contactPhone: parsed.contactPhone ?? draft.contactPhone ?? null,
    patientName: parsed.patientName ?? draft.patientName ?? null,
  };
}

export function draftMissing(draft: RequestDraft): string[] {
  const missing: string[] = [];
  if (!draft.bloodGroup) {
    missing.push(
      draft.bloodGroupSignUnknown
        ? `blood group (${draft.bloodGroupSignUnknown}+ or ${draft.bloodGroupSignUnknown}-)`
        : "blood group",
    );
  }
  if (!draft.district && !draft.hospitalName) missing.push("hospital or district");
  if (!draft.contactPhone) missing.push("contact number");
  return missing;
}

export function parseDonorDraft(draft: RequestDraft, parsed: ParsedMessage): RequestDraft {
  return {
    bloodGroup: parsed.bloodGroup ?? draft.bloodGroup ?? null,
    district: parsed.district ?? draft.district ?? null,
    city: parsed.city ?? draft.city ?? null,
    contactPhone: parsed.contactPhone ?? draft.contactPhone ?? null,
  };
}

export const KNOWN_PROVINCES = COUNTRY.provinces;
