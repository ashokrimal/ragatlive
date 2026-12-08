/**
 * Server-only client for Abstract's Phone Intelligence API.
 *
 * Credentials come from `ABSTRACT_PHONE_INTELLIGENCE_API_KEY` and are never
 * exposed to the browser, logged, or committed. Use `lookupPhoneIntelligence`.
 */

export const PHONE_INTELLIGENCE_API_KEY_VAR = "ABSTRACT_PHONE_INTELLIGENCE_API_KEY";

export interface PhoneIntelligenceConfig {
  configured: boolean;
}

export function phoneIntelligenceConfig(): PhoneIntelligenceConfig {
  const apiKey = (process.env[PHONE_INTELLIGENCE_API_KEY_VAR] ?? "").trim();
  return { configured: Boolean(apiKey) };
}
export const PHONE_INTELLIGENCE_ENDPOINT = "https://phoneintelligence.abstractapi.com/v1/";
export const PHONE_INTELLIGENCE_TIMEOUT_MS = 10_000;

export interface PhoneFormat {
  international?: string | null;
  national?: string | null;
}

export interface PhoneCarrier {
  name?: string | null;
  line_type?: string | null;
  mcc?: number | null;
  mnc?: number | null;
}

export interface PhoneLocation {
  country_name?: string | null;
  country_code?: string | null;
  country_prefix?: string | null;
  region?: string | null;
  city?: string | null;
  timezone?: string | null;
}

export interface PhoneMessaging {
  sms_domain?: string | null;
  sms_email?: string | null;
}

export interface PhoneValidation {
  is_valid?: boolean | null;
  line_status?: string | null;
  is_voip?: boolean | null;
  minimum_age?: number | null;
}

export interface PhoneRegistration {
  name?: string | null;
  type?: string | null;
}

export interface PhoneRisk {
  risk_level?: string | null;
  is_disposable?: boolean | null;
  is_abuse_detected?: boolean | null;
}

export interface PhoneBreachDomain {
  domain?: string | null;
  breach_date?: string | null;
}

export interface PhoneBreaches {
  total_breaches?: number | null;
  date_first_breached?: string | null;
  date_last_breached?: string | null;
  breached_domains?: PhoneBreachDomain[] | null;
}

export interface PhoneIntelligence {
  phone_number?: string | null;
  phone_format?: PhoneFormat | null;
  phone_carrier?: PhoneCarrier | null;
  phone_location?: PhoneLocation | null;
  phone_messaging?: PhoneMessaging | null;
  phone_validation?: PhoneValidation | null;
  phone_registration?: PhoneRegistration | null;
  phone_risk?: PhoneRisk | null;
  phone_breaches?: PhoneBreaches | null;
}

export type PhoneIntelligenceResult =
  | { ok: true; data: PhoneIntelligence }
  | { ok: false; error: string; status?: number };

function normalizePhone(input: string): string | null {
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  const withPlus = cleaned.startsWith("+") ? cleaned : `+${cleaned}`;
  if (!/^\+\d{7,15}$/.test(withPlus)) return null;
  return withPlus;
}

export function validatePhone(input: unknown): string | null {
  if (typeof input !== "string") return null;
  return normalizePhone(input);
}

export async function lookupPhoneIntelligence(
  phone: string,
): Promise<PhoneIntelligenceResult> {
  const normalized = normalizePhone(phone);
  if (!normalized) {
    return { ok: false, error: "Invalid phone number. Use international format, e.g. +14152007986." };
  }

  const apiKey = (process.env[PHONE_INTELLIGENCE_API_KEY_VAR] ?? "").trim();
  if (!apiKey) {
    return { ok: false, error: "Phone Intelligence provider is not configured." };
  }

  try {
    const response = await fetch(PHONE_INTELLIGENCE_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ phone: normalized }),
      signal: AbortSignal.timeout(PHONE_INTELLIGENCE_TIMEOUT_MS),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      const snippet = text.slice(0, 200);
      switch (response.status) {
        case 400:
          return { ok: false, error: "Invalid input.", status: 400 };
        case 401:
          return { ok: false, error: "Authentication failed.", status: 401 };
        case 422:
          return { ok: false, error: "Quota reached.", status: 422 };
        case 429:
          return { ok: false, error: "Rate limit exceeded.", status: 429 };
        case 503:
          return { ok: false, error: "Service unavailable.", status: 503 };
        default:
          return {
            ok: false,
            error: `Upstream error (${response.status})${snippet ? `: ${snippet}` : ""}`,
            status: response.status,
          };
      }
    }

    const payload = (await response.json().catch(() => null)) as PhoneIntelligence | null;
    if (!payload || typeof payload !== "object") {
      return { ok: false, error: "Invalid response from provider." };
    }
    return { ok: true, data: payload };
  } catch (error) {
    const message = (error as Error)?.message ?? "Unknown error";
    return { ok: false, error: `Request failed: ${message}` };
  }
}
