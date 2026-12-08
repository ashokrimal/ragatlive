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

export type RequestSource = "WEB" | "WHATSAPP";

export interface BloodRequest {
  id: string;
  shortCode: string;
  bloodGroup: BloodGroup;
  unitsNeeded: number;
  urgency: Urgency;
  patientName: string | null;
  hospitalName: string;
  city: string;
  district: string;
  contactPhone: string;
  requesterWaId: string | null;
  status: RequestStatus;
  source: RequestSource;
  notes: string | null;
  hospitalVerified?: boolean;
  phoneVerified?: boolean;
  createdAt: string;
  fulfilledAt: string | null;
  expiresAt: string;
}

export type AlertChannel = "WHATSAPP" | "EMAIL" | "BOTH";

export interface Donor {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  phone: string;
  waId: string | null;
  email: string | null;
  emailOptIn: boolean;
  whatsappOptIn: boolean;
  city: string;
  district: string;
  isAvailable: boolean;
  lastDonatedAt: string | null;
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
  unitsNeeded: number;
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
  createdAt: string;
  fulfilledAt: string | null;
  expiresAt: string;
}

/** Which transport carried a donor alert. */
export type DonorAlertChannel = "WHATSAPP" | "TELEGRAM";
