import type { AvailabilitySchedule } from "./availability";

export const BLOOD_COMPONENTS = ["WHOLE_BLOOD", "PLATELETS", "PLASMA"] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const URGENCIES = ["CRITICAL", "URGENT", "NORMAL"] as const;
export type Urgency = (typeof URGENCIES)[number];

export const REQUEST_STATUSES = [
  "ACTIVE",
  "FULFILLED",
  "EXPIRED",
  "CANCELLED",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RequestOutcome = "ARRANGED" | "NOT_ARRANGED";

export type RequestSource = "WEB" | "WHATSAPP";

export interface BloodRequest {
  id: string;
  shortCode: string;
  bloodGroup: BloodGroup;
  component?: BloodComponent;
  unitsNeeded: number;
  unitsArranged?: number;
  outcome?: RequestOutcome | null;
  outcomeAt?: string | null;
  urgency: Urgency;
  patientName: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string;
  requesterWaId: string | null;
  /** Hash of the secret close token; never sent to the browser. */
  closeTokenHash?: string | null;
  /** Raw close token, returned only at creation time. */
  closeToken?: string;
  /** When the pre-expiry reminder was claimed. Null means it is still due. */
  renewalReminderSentAt?: string | null;
  /** When the request was escalated because no donor offered in time. */
  escalatedAt?: string | null;
  /** When the blood-bank fallback was first recorded for this request. */
  bankFallbackRecordedAt?: string | null;
  /** Blood bank and stock group recorded as the source of a fallback fulfillment. */
  fulfilledBankId?: string | null;
  fulfilledBankGroup?: BloodGroup | null;
  /** Units taken from the recorded bank stock row. */
  fulfilledBankUnits?: number | null;
  /** Bank, stock group and units reserved for this request before fulfillment. */
  reservedBankId?: string | null;
  reservedBankGroup?: BloodGroup | null;
  reservedBankUnits?: number | null;
  /** When the bank stock was reserved for this request. */
  bankReservedAt?: string | null;
  /** When the recorded bank was credited with a fulfillment. */
  bankCreditedAt?: string | null;
  /** Hash of the one-time renew token; cleared after a successful renew. */
  renewTokenHash?: string | null;
  /** Hash of the one-time hospital confirmation token. */
  hospitalConfirmationTokenHash?: string | null;
  /** Expiry of the pending hospital confirmation token. */
  hospitalConfirmationExpiresAt?: string | null;
  /** When a hospital confirmed this request. */
  hospitalConfirmedAt?: string | null;
  /** Name of the person who confirmed at the hospital. */
  hospitalConfirmedByName?: string | null;
  /** Role of the person who confirmed at the hospital. */
  hospitalConfirmedByRole?: string | null;
  /** Short lease held while the reminder is being sent. */
  renewalClaimExpiresAt?: string | null;
  /** Last time the requester renewed this request. */
  renewedAt?: string | null;
  status: RequestStatus;
  source: RequestSource;
  notes: string | null;
  hospitalVerified?: boolean;
  phoneVerified?: boolean;
  /** Lowercase country pack code, e.g. "np". */
  countryCode?: string;
  /** Client-supplied idempotency key for request creation. */
  idempotencyKey?: string | null;
  /** Set when a phone posts many requests in a short window. */
  anomalyFlag?: boolean;
  createdAt: string;
  fulfilledAt: string | null;
  expiresAt: string;
}

export type AlertChannel = "WHATSAPP" | "EMAIL" | "BOTH";

export interface Donor {
  id: string;
  /** Short public ID a donor can use to link a bot account. */
  donorCode?: string | null;
  name: string;
  bloodGroup: BloodGroup;
  phone: string;
  waId: string | null;
  /** Bot account ids linked to this donor, so commands need not repeat the phone. */
  discordUserId?: string | null;
  telegramUserId?: string | null;
  email: string | null;
  emailOptIn: boolean;
  whatsappOptIn: boolean;
  /** Preferred alert platform. Null/undefined means alert every linked platform. */
  alertPlatform?: "WHATSAPP" | "TELEGRAM" | "DISCORD" | "SMS" | null;
  /** Opt-in flag for SMS donor alerts. */
  smsOptIn?: boolean;
  /** Opt-in flag for voice (IVR) donor alerts. */
  voiceOptIn?: boolean;
  /** Opt-in flag for predictive shortage alerts. Off by default. */
  predictiveOptIn?: boolean;
  /** Pause all donor alerts for this donor. */
  alertsPaused?: boolean;
  /** Maximum donor alerts per day. Null means the default. */
  dailyAlertCap?: number | null;
  /** Quiet hours start (0-23). Null means no quiet hours. */
  quietHoursStart?: number | null;
  /** Quiet hours end (0-23). Null means no quiet hours. */
  quietHoursEnd?: number | null;
  city: string;
  district: string;
  /** Lowercase country pack code, e.g. "np". */
  countryCode?: string;
  isAvailable: boolean;
  /** Weekly schedule; empty/undefined means matching any time. */
  availabilitySchedule?: AvailabilitySchedule;
  /** When the availability schedule was last updated. */
  availabilityUpdatedAt?: string | null;
  lastDonatedAt: string | null;
  /** Self-reported age in years, when provided. */
  age?: number | null;
  /** Self-reported weight in kilograms, when provided. */
  weightKg?: number | null;
  /** Self-reported health screening result. Null means not yet answered. */
  healthOk?: boolean | null;
  /** Last time the donor confirmed they meet donation eligibility. */
  eligibilityConfirmedAt?: string | null;
  /** True only when the donor chose to appear in the public directory. */
  publicListed?: boolean;
  /** True when a phone OTP or an email link proved this contact. */
  phoneVerified?: boolean;
  emailVerified?: boolean;
  /** Self-reported donations recorded through the bot or the donor page. */
  donationCount?: number;
  helpfulCount?: number;
  /** Offers made in response to donor alerts. */
  offerCount?: number;
  /** Donations that led to a fulfilled request. */
  fulfillmentCount?: number;
  /** Offers on requests that expired or were cancelled without fulfillment. */
  noShowCount?: number;
  /** Times a donor donated inside the 90-day cooldown. */
  cooldownViolationCount?: number;
  /** Last time an offer by this donor ended without fulfillment. */
  lastNoShowAt?: string | null;
  /** Last recorded response time from alert to offer, in milliseconds. */
  responseTimeMs?: number | null;
  /** Rolling average response time from alert to offer, in milliseconds. */
  avgResponseTimeMs?: number | null;
  /** Number of offers that contributed to avgResponseTimeMs. */
  responseCount?: number | null;
  /** Last time the donor confirmed they are still willing to donate. */
  lastConfirmedAt?: string;
  /** Last time a re-engagement reminder was sent. */
  reengagementSentAt?: string | null;
  /** Last time the bot or form told this donor about the public directory. */
  visibilityPromptedAt?: string;
  // Donor notification preferences: empty/undefined means "all compatible".
  alertDistricts?: string[];
  alertBloodGroups?: string[];
  createdAt: string;
  // Opt-in, privacy-preserving coarse location. Stored rounded to ~1 km and
  // never rendered publicly; used only to rank donors by proximity to a hospital.
  locationConsent?: boolean;
  locationLat?: number | null;
  locationLng?: number | null;
}

export interface PublicDonor {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  countryCode?: string;
  province: string | null;
  donationCount: number;
  lastDonatedAt: string | null;
  isAvailable: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

export interface WhatsAppSession {
  waId: string;
  currentIntent: "IDLE" | "CREATE_REQUEST" | "REGISTER_DONOR";
  draftPayload: Record<string, unknown>;
  updatedAt: string;
}

export interface MessageLog {
  id: string;
  waId: string;
  direction: "IN" | "OUT";
  body: string;
  createdAt: string;
}

export interface Database {
  requests: BloodRequest[];
  donors: Donor[];
  sessions: Record<string, WhatsAppSession>;
  messages: MessageLog[];
}

/** Request shape safe to hand to the browser: contact is hidden unless ACTIVE. */
export interface PublicRequest {
  shortCode: string;
  bloodGroup: BloodGroup;
  component?: BloodComponent;
  unitsNeeded: number;
  unitsArranged?: number;
  outcome?: RequestOutcome | null;
  outcomeAt?: string | null;
  urgency: Urgency;
  patientName: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string | null;
  respondedDonors: number;
  status: RequestStatus;
  source: RequestSource;
  notes: string | null;
  hospitalVerified: boolean;
  phoneVerified: boolean;
  hospitalConfirmedAt?: string | null;
  hospitalConfirmedByName?: string | null;
  hospitalConfirmedByRole?: string | null;
  countryCode?: string;
  createdAt: string;
  fulfilledAt: string | null;
  expiresAt: string;
}

/** Which transport carried a donor alert. */
export type DonorAlertChannel =
  | "WHATSAPP"
  | "TELEGRAM"
  | "DISCORD"
  | "SMS"
  | "VOICE";

/** One matching request in a donor's web alert inbox. No contact data. */
export interface DonorWebAlert {
  shortCode: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  urgency: Urgency;
  hospitalName: string;
  city: string;
  district: string;
  countryCode?: string;
  createdAt: string;
  expiresAt: string;
}
