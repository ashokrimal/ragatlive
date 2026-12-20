import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  applyScheduleFilter,
  normalizeSchedule,
} from "@/shared/availability";
import { normalizePhone } from "@/shared/utils";
import {
  COMPATIBLE_DONORS as COMPATIBLE_GROUPS,
  canDonateTo,
  compatibleRecipientGroups,
  isReadyDonor,
} from "@/shared/blood-logic";
import { isEligibleDonor } from "@/shared/donor-eligibility";
import { donorReliabilityScore, donorReliabilityTier } from "@/shared/donor-reputation";
import {
  PREDICTIVE_ALERT_CAPS,
  PREDICTIVE_CLAIM_STALE_MINUTES,
  PREDICTIVE_RESPONSE_WINDOW_DAYS,
  type DemandForecast,
  type DemandHistoryPoint,
  type PredictiveAlertCaps,
} from "@/shared/demand-forecast";
import {
  DEFAULT_FILTERS,
  MAX_PAGE_SIZE,
  resolveRequestStatus,
} from "@/shared/request-filters";
import type { RequestFilters } from "@/shared/request-filters";
import type {
  BloodComponent,
  BloodGroup,
  BloodRequest,
  Donor,
  DonorAlertChannel,
  DonorWebAlert,
  MessageLog,
  RequestStatus,
  WhatsAppSession,
} from "@/shared/types";
import {
  DUPLICATE_REQUEST_WINDOW_MS,
  isDuplicateRequest,
  type DuplicateCandidate,
} from "@/shared/anti-abuse";
import { getActiveCountryPack } from "@/data/countries";
import { makeDonorCode, makeId, makeShortCode } from "@/shared/utils";
import { hospitalCoordinates, haversineKm } from "@/shared/hospitals";
import { RETENTION_DAYS, type PurgeSummary } from "@/server/retention";
import {
  DONOR_FRESHNESS,
  isDueForReengagement,
  isQuietHour,
  isStaleDonor,
} from "@/server/donor-freshness";
import { isSmsConfigured } from "@/server/sms";
import { isVoiceConfigured } from "@/server/voice";
import type {
  AbuseReportInput,
  AbuseReportRow,
  AlertCandidate,
  AlertDeliverySummary,
  ChannelDeliveryCounts,
  CreateRequestInput,
  CronRun,
  EmailAlertCandidate,
  EmailAlertDeliverySummary,
  ExpiredRequestInfo,
  FailedDonorAlert,
  DonorAlertDelivery,
  PredictiveAlertCandidate,
  PredictiveAlertMetrics,
  PredictiveChannel,
  RegisterDonorInput,
  ReengagementCandidate,
  RenewalReminder,
  SavedDemandForecast,
  RequestPage,
  UpdateDonorAlertPreferencesInput,
} from "./index";

const REQUEST_TTL_HOURS = 24;

interface MemoryDonorAlert {
  id: string;
  requestId: string;
  phone: string;
  status: "SENT" | "FAILED";
  error: string | null;
  channel: DonorAlertChannel;
  createdAt: string;
  messageId: string | null;
  deliveryStatus: string | null;
  deliveryError: string | null;
  deliveryUpdatedAt: string | null;
  donorResponse: "OFFERED" | "DECLINED" | "PENDING" | null;
  respondedAt: string | null;
  checkedInAt: string | null;
  checkInProofFileName: string | null;
  retryCount: number;
  lastRetryAt: string | null;
  lastRetryError: string | null;
}

interface MemoryDonorEmailAlert {
  id: string;
  requestId: string;
  phone: string;
  email: string;
  status: "SENT" | "FAILED";
  messageId: string | null;
  error: string | null;
  createdAt: string;
}

interface MemoryDonorOffer {
  id: string;
  requestId: string;
  donorName: string;
  etaMinutes: number;
  createdAt: string;
}

interface MemoryAbuseReport {
  id: string;
  requestId: string;
  shortCode: string;
  reason: string;
  details: string | null;
  reporterPhone: string | null;
  reporterKey: string;
  createdAt: string;
}

interface MemoryVerifiedHospital {
  id: string;
  name: string;
  district: string;
  countryCode?: string;
  createdAt: string;
}

interface MemoryPhoneVerification {
  id: string;
  phone: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
}

interface MemoryContactRelay {
  id: string;
  code: string;
  requestId: string;
  donorPhone: string;
  donorWaId: string | null;
  requesterWaId: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
}

interface MemoryRelayMessage {
  id: string;
  relayId: string;
  senderWaId: string;
  bodyHash: string;
  bodyLength: number;
  createdAt: string;
}

interface MemoryEmailVerification {
  id: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
}

interface MemoryBloodBank {
  countryCode?: string;
  id: string;
  name: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  phoneAlt: string | null;
  hours: string | null;
  status: "PENDING" | "APPROVED";
  submittedAt: string;
  reviewedAt: string | null;
}

interface MemoryPredictiveAlert {
  id: string;
  forecastId: string | null;
  donorPhone: string;
  district: string;
  bloodGroup: string;
  channel: PredictiveChannel;
  status: "PENDING" | "SENT" | "FAILED";
  error: string | null;
  donorResponse: "OFFERED" | "DECLINED" | "PENDING" | null;
  respondedAt: string | null;
  checkedInAt: string | null;
  checkInProofFileName: string | null;
  createdAt: string;
}

interface MemorySponsorReport {
  id: string;
  method: string;
  amount: number | null;
  donorName: string | null;
  message: string | null;
  reportedOn: string;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  createdAt: string;
  reviewedAt: string | null;
}

interface MemorySupporterNameRequest {
  id: string;
  currentName: string;
  newName: string | null;
  reason: string | null;
  status: "PENDING" | "DONE";
  createdAt: string;
  reviewedAt: string | null;
}

interface MemoryNoShowDispute {
  id: string;
  donorId: string | null;
  phone: string;
  reason: string | null;
  status: "PENDING" | "RESOLVED" | "REJECTED";
  createdAt: string;
  resolvedAt: string | null;
}

interface MemoryDonorFeedback {
  id: string;
  requestId: string;
  donorPhone: string;
  helpful: boolean;
  createdAt: string;
}

interface MemoryAdminAuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}

interface MemoryRequestStatusChange {
  id: string;
  at: string;
  shortCode: string;
  requestId: string | null;
  fromStatus: string | null;
  toStatus: string;
  actor: string | null;
}

interface MemoryDonorProof {
  id: string;
  donorId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
  uploadedAt: string;
  viewedAt: string | null;
}

interface MemoryEmailSuppression {
  email: string;
  reason: string;
  createdAt: string;
}

interface MemoryBloodBankStock {
  id: string;
  bankId: string;
  bloodGroup: string;
  unitsAvailable: number;
  source: string | null;
  updatedAt: string;
  fallbackCount: number;
  fulfilledCount: number;
  reservedUnits: number;
}

interface MemoryStore {
  requests: BloodRequest[];
  donors: Donor[];
  demandForecasts: SavedDemandForecast[];
  predictiveAlerts: MemoryPredictiveAlert[];
  verifiedHospitals: MemoryVerifiedHospital[];
  phoneVerifications: MemoryPhoneVerification[];
  emailVerifications: MemoryEmailVerification[];
  bloodBanks: MemoryBloodBank[];
  contactRelays: MemoryContactRelay[];
  relayMessages: MemoryRelayMessage[];
  sessions: Map<string, WhatsAppSession>;
  messages: MessageLog[];
  donorAlerts: MemoryDonorAlert[];
  donorFeedback: MemoryDonorFeedback[];
  adminAuditLog: MemoryAdminAuditEntry[];
  requestStatusChanges: MemoryRequestStatusChange[];
  donorProofs: MemoryDonorProof[];
  emailSuppressions: MemoryEmailSuppression[];
  bloodBankStock: MemoryBloodBankStock[];
  noShowDisputes: MemoryNoShowDispute[];
  donorEmailAlerts: MemoryDonorEmailAlert[];
  donorOffers: MemoryDonorOffer[];
  abuseReports: MemoryAbuseReport[];
  sponsorReports: MemorySponsorReport[];
  supporterNameRequests: MemorySupporterNameRequest[];
  cronRuns: CronRun[];
  webhookDeliveries: Map<string, number>;
  alertDispatchKeys: string[];
}

function emptyStore(): MemoryStore {
  return {
    requests: [],
    donors: [],
    verifiedHospitals: [],
    phoneVerifications: [],
    emailVerifications: [],
    bloodBanks: [],
    contactRelays: [],
    relayMessages: [],
    sessions: new Map(),
    messages: [],
    donorAlerts: [],
    donorFeedback: [],
    adminAuditLog: [],
    requestStatusChanges: [],
    donorProofs: [],
    emailSuppressions: [],
    bloodBankStock: [],
    noShowDisputes: [],
    donorEmailAlerts: [],
    donorOffers: [],
    abuseReports: [],
    sponsorReports: [],
    supporterNameRequests: [],
    cronRuns: [],
    webhookDeliveries: new Map(),
    demandForecasts: [],
    predictiveAlerts: [],
    alertDispatchKeys: [],
  };
}

/**
 * Drop every in-memory row. Tests use this between cases; the next store
 * call builds a fresh one. Never call it in a running app: requests and
 * donors that live only in memory would be lost.
 */
export function memResetStore(): void {
  const g = globalThis as unknown as { __ragatLiveMemoryDb?: MemoryStore };
  g.__ragatLiveMemoryDb = emptyStore();
}

function getStore(): MemoryStore {
  const g = globalThis as unknown as { __ragatLiveMemoryDb?: MemoryStore };
  g.__ragatLiveMemoryDb ??= emptyStore();
  g.__ragatLiveMemoryDb.donorEmailAlerts ??= [];
  g.__ragatLiveMemoryDb.donorOffers ??= [];
  g.__ragatLiveMemoryDb.adminAuditLog ??= [];
  g.__ragatLiveMemoryDb.requestStatusChanges ??= [];
  g.__ragatLiveMemoryDb.donorProofs ??= [];
  g.__ragatLiveMemoryDb.emailSuppressions ??= [];
  g.__ragatLiveMemoryDb.bloodBankStock ??= [];
  g.__ragatLiveMemoryDb.demandForecasts ??= [];
  g.__ragatLiveMemoryDb.predictiveAlerts ??= [];
  g.__ragatLiveMemoryDb.contactRelays ??= [];
  g.__ragatLiveMemoryDb.relayMessages ??= [];
  g.__ragatLiveMemoryDb.cronRuns ??= [];
  g.__ragatLiveMemoryDb.alertDispatchKeys ??= [];
  return g.__ragatLiveMemoryDb;
}

export function memRecordCronRun(
  job: string,
  status: "SUCCESS" | "FAILED",
  summary: Record<string, unknown> | null = null,
): CronRun {
  const run: CronRun = {
    id: makeId(),
    job,
    status,
    summary: summary ? { ...summary } : null,
    ranAt: new Date().toISOString(),
  };
  getStore().cronRuns.push(run);
  return run;
}

export function memListLatestCronRuns(): CronRun[] {
  const latest = new Map<string, CronRun>();
  for (const run of getStore().cronRuns) {
    const current = latest.get(run.job);
    if (!current || run.ranAt >= current.ranAt) latest.set(run.job, run);
  }
  return [...latest.values()];
}

function normalizeRequest(r: BloodRequest): BloodRequest {
  return {
    ...r,
    component: (r.component ?? "WHOLE_BLOOD") as BloodComponent,
    status: resolveRequestStatus(r.status, r.expiresAt),
  };
}

function urgencyRank(urgency: BloodRequest["urgency"]): number {
  if (urgency === "CRITICAL") return 0;
  if (urgency === "URGENT") return 1;
  return 2;
}

function matchesStatus(
  status: RequestStatus,
  filter: RequestFilters["status"],
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "active":
    case "ACTIVE":
      return status === "ACTIVE";
    case "fulfilled":
    case "FULFILLED":
      return status === "FULFILLED";
    case "expired":
    case "EXPIRED":
      return status === "EXPIRED";
    case "closed":
      return status !== "ACTIVE";
    default:
      return status === filter;
  }
}

export function memGetRequestsByContactPhone(phone: string): BloodRequest[] {
  const store = getStore();
  return store.requests.map(normalizeRequest).filter((r) => r.contactPhone === phone);
}

export function memAnonymizeRequestsByContactPhone(phone: string): number {
  const store = getStore();
  let count = 0;
  for (const request of store.requests) {
    if (request.contactPhone !== phone) continue;
    request.contactPhone = "purged";
    request.requesterWaId = null;
    request.patientName = null;
    request.notes = null;
    if (request.status === "ACTIVE") request.status = "CANCELLED";
    count += 1;
  }
  return count;
}

export function memListRequests(
  filters: RequestFilters = DEFAULT_FILTERS,
): RequestPage {
  const store = getStore();
  const filtered = store.requests
    .map(normalizeRequest)
    .filter((r) => {
      if (!matchesStatus(r.status, filters.status)) return false;
      if (filters.district && r.district !== filters.district) return false;
      if (filters.bloodGroup && r.bloodGroup !== filters.bloodGroup) return false;
      if (filters.urgency && r.urgency !== filters.urgency) return false;
      return true;
    })
    .sort((a, b) => {
      const aActive = a.status === "ACTIVE" ? 1 : 0;
      const bActive = b.status === "ACTIVE" ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      if (a.phoneVerified !== b.phoneVerified) return Number(b.phoneVerified) - Number(a.phoneVerified);
      return b.createdAt.localeCompare(a.createdAt);
    });

  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, filters.limit));
  const offset = Math.max(0, filters.offset);
  return {
    requests: filtered.slice(offset, offset + limit),
    total: filtered.length,
  };
}

export function memGetRequestByCode(code: string): BloodRequest | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  return found ? normalizeRequest(found) : null;
}

export function memGetActiveRequestForWaId(waId: string): BloodRequest | null {
  const found = getStore()
    .requests.map(normalizeRequest)
    .filter((r) => r.requesterWaId === waId && r.status === "ACTIVE")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return found ?? null;
}

export function memCountActiveRequestsForPhone(phone: string): number {
  return getStore()
    .requests.map(normalizeRequest)
    .filter(
      (r) =>
        r.status === "ACTIVE" &&
        (r.contactPhone === phone || r.requesterWaId === phone),
    ).length;
}

export function memFindRecentDuplicateRequest(
  candidate: DuplicateCandidate,
  windowMs: number = DUPLICATE_REQUEST_WINDOW_MS,
): BloodRequest | null {
  const now = Date.now();
  const matches = getStore()
    .requests.map(normalizeRequest)
    .filter((request) =>
      isDuplicateRequest(request, candidate, now, windowMs),
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return matches[0] ?? null;
}

export function memFindRequestByIdempotencyKey(
  key: string,
): BloodRequest | null {
  if (!key) return null;
  const match = getStore()
    .requests.map(normalizeRequest)
    .find((request) => request.idempotencyKey === key);
  return match ?? null;
}

export function memCreateRequestDetailed(input: CreateRequestInput): { request: BloodRequest; created: boolean } {
  const store = getStore();
  if (input.idempotencyKey) {
    const existing = store.requests
      .map(normalizeRequest)
      .find((r) => r.idempotencyKey === input.idempotencyKey);
    if (existing) return { request: { ...existing, closeToken: undefined } as BloodRequest, created: false };
  }
  const codes = new Set(store.requests.map((r) => r.shortCode));
  const shortCode = makeShortCode(codes);
  const now = new Date();
  const closeToken = randomBytes(32).toString("hex");
  const closeTokenHash = createHash("sha256").update(closeToken).digest("hex");
  const unitsNeeded = Math.min(
    10,
    Math.max(1, Math.round(input.unitsNeeded ?? 1)),
  );
  const created: BloodRequest = {
    id: makeId(),
    shortCode,
    bloodGroup: input.bloodGroup,
    component: (input.component ?? "WHOLE_BLOOD") as BloodComponent,
    unitsNeeded,
    unitsArranged: 0,
    outcome: null,
    outcomeAt: null,
    bankFallbackRecordedAt: null,
    fulfilledBankId: null,
    fulfilledBankGroup: null,
    fulfilledBankUnits: null,
    bankCreditedAt: null,
    urgency: input.urgency ?? "URGENT",
    patientName: input.patientName?.trim() || null,
    hospitalName: input.hospitalName.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
    contactPhone: input.contactPhone,
    requesterWaId: input.requesterWaId ?? input.contactPhone,
    status: "ACTIVE",
    closeTokenHash,
    hospitalVerified:
      input.hospitalVerified ??
      getStore().verifiedHospitals.some(
        (h) =>
          h.name.toLowerCase() === input.hospitalName.trim().toLowerCase() &&
          h.district.toLowerCase() === input.district.trim().toLowerCase(),
      ),
    phoneVerified:
      input.phoneVerified ??
      getStore().phoneVerifications.some(
        (v) =>
          v.phone === (normalizePhone(input.contactPhone) || input.contactPhone.trim()) &&
          v.verifiedAt !== null,
      ),
    countryCode: input.countryCode ?? getActiveCountryPack().code,
    source: input.source ?? "WEB",
    notes: input.notes?.trim() || null,
    idempotencyKey: input.idempotencyKey ?? null,
    anomalyFlag: input.anomalyFlag ?? false,
    createdAt: now.toISOString(),
    fulfilledAt: null,
    expiresAt: new Date(
      now.getTime() + REQUEST_TTL_HOURS * 3600_000,
    ).toISOString(),
  };
  store.requests.push(created);
  return { request: { ...created, closeToken } as BloodRequest, created: true };
}

export function memCreateRequest(input: CreateRequestInput): BloodRequest {
  return memCreateRequestDetailed(input).request;
}

export function memSetRequestStatus(
  code: string,
  status: RequestStatus,
  actor: string | null = null,
): BloodRequest | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  if (!found) return null;
  const previousStatus = found.status;
  const wasActive = found.status === "ACTIVE";
  found.status = status;
  found.fulfilledAt = status === "FULFILLED" ? new Date().toISOString() : null;
  if (wasActive && (status === "EXPIRED" || status === "CANCELLED")) {
    const offered = new Set(
      getStore()
        .donorAlerts.filter(
          (a) => a.requestId === found.id && a.donorResponse === "OFFERED",
        )
        .map((a) => a.phone),
    );
    for (const phone of offered) {
      const donor = getStore().donors.find(
        (d) => d.phone === phone || d.waId === phone,
      );
      if (donor) donor.noShowCount = (donor.noShowCount ?? 0) + 1;
    }
  }
  if (status !== "ACTIVE") {
    memCloseContactRelaysForRequest(found.id);
    found.patientName = null;
    found.notes = null;
    found.contactPhone = "purged";
    found.requesterWaId = null;
    found.hospitalConfirmationTokenHash = null;
    found.hospitalConfirmationExpiresAt = null;
    memReleaseBankStockReservation(found.shortCode);
  }
  if (previousStatus !== status) {
    memRecordRequestStatusChange({
      shortCode: found.shortCode,
      requestId: found.id,
      fromStatus: previousStatus,
      toStatus: status,
      actor,
    });
  }
  return normalizeRequest(found);
}

export function memMarkRequestPhoneVerified(code: string): BloodRequest | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  if (!found || found.status !== "ACTIVE") return null;
  found.phoneVerified = true;
  return normalizeRequest(found);
}

export function memListEscalationCandidates(now = Date.now()): BloodRequest[] {
  const out: BloodRequest[] = [];
  for (const r of getStore().requests) {
    if (r.status !== "ACTIVE" || r.escalatedAt) continue;
    const limitMs = r.urgency === "CRITICAL" ? 20 * 60 * 1000 : 60 * 60 * 1000;
    if (now - new Date(r.createdAt).getTime() < limitMs) continue;
    if (memCountDonorOffers(r.id) > 0) continue;
    out.push(normalizeRequest(r));
  }
  return out;
}

export function memMarkRequestEscalated(id: string): BloodRequest | null {
  const found = getStore().requests.find((r) => r.id === id);
  if (!found) return null;
  found.escalatedAt = new Date().toISOString();
  return normalizeRequest(found);
}

export function memMarkBankFallbackRecorded(id: string): BloodRequest | null {
  const found = getStore().requests.find((r) => r.id === id);
  if (!found) return null;
  found.bankFallbackRecordedAt = new Date().toISOString();
  return normalizeRequest(found);
}

function normalizeOutcome(value: unknown): "ARRANGED" | "NOT_ARRANGED" | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? "ARRANGED" : "NOT_ARRANGED";
  if (typeof value === "number") return value > 0 ? "ARRANGED" : "NOT_ARRANGED";
  const v = String(value).trim().toUpperCase().replace(/\s+/g, "_");
  if (["ARRANGED", "FULFILLED", "YES", "TRUE", "1", "DONE"].includes(v)) return "ARRANGED";
  if (["NOT_ARRANGED", "NOT-ARRANGED", "CANCELLED", "NO", "FALSE", "0", "FAILED"].includes(v)) return "NOT_ARRANGED";
  return null;
}

export function memSetRequestOutcome(
  code: string,
  outcome: string | boolean | number | null,
): BloodRequest | null {
  const normalizedCode = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalizedCode,
  );
  if (!found) return null;
  const value = normalizeOutcome(outcome);
  if (!value) return null;
  const wasArranged = found.outcome === "ARRANGED";
  found.outcome = value as any;
  found.outcomeAt = new Date().toISOString();
  if (value === "ARRANGED" && !wasArranged) {
    const phones = new Set(
      getStore()
        .donorAlerts.filter(
          (a) => a.requestId === found.id && a.donorResponse === "OFFERED",
        )
        .map((a) => a.phone),
    );
    for (const phone of phones) memRecordDonorFulfillment(phone);
  }
  return normalizeRequest(found);
}

export function memSetRequestOutcomeByDonor(
  code: string,
  donorPhone: string,
  outcome: string | boolean | number | null,
): BloodRequest | null {
  const normalizedCode = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalizedCode,
  );
  if (!found) return null;
  const value = normalizeOutcome(outcome);
  if (!value) return null;
  const normalizedDonor = normalizePhone(donorPhone) || donorPhone.trim();
  const responded = getStore().donorAlerts.some(
    (a) =>
      a.requestId === found.id &&
      a.donorResponse === "OFFERED" &&
      (normalizePhone(a.phone) || a.phone.trim()) === normalizedDonor,
  );
  if (!responded) return null;
  const wasArranged = found.outcome === "ARRANGED";
  found.outcome = value as any;
  found.outcomeAt = new Date().toISOString();
  if (value === "ARRANGED" && !wasArranged) memRecordDonorFulfillment(donorPhone);
  return normalizeRequest(found);
}

export const memMarkRequestOutcomeByDonor = memSetRequestOutcomeByDonor;
export const memRecordRequestOutcomeByDonor = memSetRequestOutcomeByDonor;

export function memMarkRequestOutcome(
  code: string,
  outcome: string | boolean | number | null,
): BloodRequest | null {
  return memSetRequestOutcome(code, outcome);
}

export function memRecordRequestOutcome(
  code: string,
  outcome: string | boolean | number | null,
): BloodRequest | null {
  return memSetRequestOutcome(code, outcome);
}

export function memUpdateRequestOutcome(
  code: string,
  outcome: string | boolean | number | null,
): BloodRequest | null {
  return memSetRequestOutcome(code, outcome);
}

export function memUpdateRequestManage(
  code: string,
  patch: { unitsNeeded?: number; unitsArranged?: number; extendHours?: number },
): BloodRequest | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  if (!found || found.status !== "ACTIVE") return null;
  if (typeof patch.unitsNeeded === "number") {
    found.unitsNeeded = Math.min(10, Math.max(1, Math.round(patch.unitsNeeded)));
  }
  if (typeof patch.unitsArranged === "number") {
    found.unitsArranged = Math.min(
      found.unitsNeeded,
      Math.max(0, Math.round(patch.unitsArranged)),
    );
  }
  if (patch.extendHours && patch.extendHours > 0) {
    const current = new Date(found.expiresAt).getTime();
    found.expiresAt = new Date(
      Math.max(current, Date.now()) + patch.extendHours * 3600_000,
    ).toISOString();
  }
  return normalizeRequest(found);
}

export function memListDonors(): Donor[] {
  return [...getStore().donors]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((d) => ({ ...d }));
}

function nextMemoryDonorCode(): string {
  const taken = new Set(
    getStore()
      .donors.map((donor) => donor.donorCode)
      .filter((code): code is string => Boolean(code)),
  );
  let code = makeDonorCode();
  while (taken.has(code)) code = makeDonorCode();
  return code;
}

export function memRegisterDonor(input: RegisterDonorInput): Donor {
  const store = getStore();
  const name = input.name.trim();
  const normalizedEmail =
    input.email !== undefined
      ? input.email
        ? input.email.trim().toLowerCase()
        : null
      : undefined;
  const existing = store.donors.find((d) => d.phone === input.phone);
  if (existing) {
    if (!existing.donorCode) existing.donorCode = nextMemoryDonorCode();
    if (name) existing.name = name;
    existing.bloodGroup = input.bloodGroup;
    existing.city = input.city;
    existing.district = input.district;
    if (input.countryCode !== undefined) existing.countryCode = input.countryCode;
    existing.waId =
      !existing.waId || existing.waId.startsWith("web:")
        ? input.waId ?? existing.waId
        : existing.waId;
    if (input.discordUserId !== undefined) {
      existing.discordUserId = input.discordUserId ?? existing.discordUserId;
    }
    if (input.telegramUserId !== undefined) {
      existing.telegramUserId = input.telegramUserId ?? existing.telegramUserId;
    }
    if (input.alertPlatform !== undefined) {
      existing.alertPlatform = input.alertPlatform;
    }
    if (input.locationConsent !== undefined) {
      existing.locationConsent = Boolean(input.locationConsent);
      if (input.locationConsent) {
        if (typeof input.locationLat === "number") existing.locationLat = input.locationLat;
        if (typeof input.locationLng === "number") existing.locationLng = input.locationLng;
      } else {
        existing.locationLat = null;
        existing.locationLng = null;
      }
    }
    if (normalizedEmail !== undefined) {
      existing.email = normalizedEmail;
    }
    if (input.emailOptIn !== undefined) {
      existing.emailOptIn = Boolean(input.emailOptIn && existing.email);
    }
    if (input.whatsappOptIn !== undefined) {
      existing.whatsappOptIn = input.whatsappOptIn;
    }
    if (input.smsOptIn !== undefined) {
      existing.smsOptIn = input.smsOptIn;
    }
    if (input.voiceOptIn !== undefined) {
      existing.voiceOptIn = input.voiceOptIn;
    }
    if (input.alertsPaused !== undefined) {
      existing.alertsPaused = input.alertsPaused;
    }
    if (input.dailyAlertCap !== undefined) {
      existing.dailyAlertCap = input.dailyAlertCap;
    }
    if (input.quietHoursStart !== undefined) {
      existing.quietHoursStart = input.quietHoursStart;
    }
    if (input.quietHoursEnd !== undefined) {
      existing.quietHoursEnd = input.quietHoursEnd;
    }
    if (input.predictiveOptIn !== undefined) {
      existing.predictiveOptIn = input.predictiveOptIn;
    }
    existing.isAvailable = true;
    if (input.lastDonatedAt !== undefined) {
      existing.lastDonatedAt = input.lastDonatedAt;
    }
    if (input.publicListed !== undefined) {
      const existingVerified = existing.phoneVerified || existing.emailVerified;
      const verified =
        input.phoneVerified === true ||
        input.emailVerified === true ||
        existingVerified;
      existing.publicListed = input.publicListed === true && verified;
    }
    if (input.phoneVerified) existing.phoneVerified = true;
    if (input.emailVerified) existing.emailVerified = true;
    existing.lastConfirmedAt = new Date().toISOString();
    return { ...existing };
  }

  const emailValue = normalizedEmail ?? null;
  const consent = Boolean(input.locationConsent);
  const lat = consent && typeof input.locationLat === "number" ? input.locationLat : null;
  const lng = consent && typeof input.locationLng === "number" ? input.locationLng : null;

  const donorCode = nextMemoryDonorCode();

  const created: Donor = {
    id: makeId(),
    donorCode,
    name: name || "Volunteer donor",
    bloodGroup: input.bloodGroup,
    phone: input.phone,
    waId: input.waId ?? input.phone,
    discordUserId: input.discordUserId ?? null,
    telegramUserId: input.telegramUserId ?? null,
    alertPlatform: input.alertPlatform ?? null,
    email: emailValue,
    emailOptIn: Boolean(input.emailOptIn && emailValue),
    whatsappOptIn: input.whatsappOptIn ?? true,
    smsOptIn: input.smsOptIn ?? false,
    voiceOptIn: input.voiceOptIn ?? false,
    alertsPaused: input.alertsPaused ?? false,
    dailyAlertCap: input.dailyAlertCap ?? null,
    quietHoursStart: input.quietHoursStart ?? null,
    quietHoursEnd: input.quietHoursEnd ?? null,
    predictiveOptIn: input.predictiveOptIn ?? false,
    city: input.city,
    district: input.district,
    countryCode: input.countryCode ?? getActiveCountryPack().code,
    isAvailable: true,
    availabilitySchedule: [],
    availabilityUpdatedAt: null,
    lastDonatedAt: input.lastDonatedAt ?? null,
    alertDistricts: [],
    alertBloodGroups: [],
    publicListed:
      input.publicListed === true &&
      (input.phoneVerified === true || input.emailVerified === true),
    phoneVerified: Boolean(input.phoneVerified),
    emailVerified: Boolean(input.emailVerified),
    donationCount: 0,
    offerCount: 0,
    fulfillmentCount: 0,
    noShowCount: 0,
    cooldownViolationCount: 0,
    lastConfirmedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    locationConsent: consent,
    locationLat: lat,
    locationLng: lng,
  };
  store.donors.push(created);
  return { ...created };
}

export function memGetDonorByPhone(phone: string): Donor | null {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const found = getStore().donors.find(
    (d) =>
      d.phone === normalized ||
      (normalizePhone(d.waId ?? "") ?? d.waId?.trim()) === normalized,
  );
  return found ? { ...found } : null;
}

export function memGetDonorByCode(code: string): Donor | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().donors.find(
    (d) => (d.donorCode ?? "").toUpperCase() === normalized,
  );
  return found ? { ...found } : null;
}

export function memSetDonorDiscordId(
  code: string,
  discordUserId: string,
): Donor | null {
  const found = getStore().donors.find(
    (d) => (d.donorCode ?? "").toUpperCase() === code.trim().toUpperCase(),
  );
  if (!found) return null;
  found.discordUserId = discordUserId;
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memSetDonorTelegramIdByCode(
  code: string,
  telegramUserId: string,
): Donor | null {
  const found = getStore().donors.find(
    (d) => (d.donorCode ?? "").toUpperCase() === code.trim().toUpperCase(),
  );
  if (!found) return null;
  found.telegramUserId = telegramUserId;
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memGetDonorByDiscordId(userId: string): Donor | null {
  const found = getStore().donors.find((d) => d.discordUserId === userId);
  return found ? { ...found } : null;
}

export function memGetDonorByTelegramId(userId: string): Donor | null {
  const found = getStore().donors.find((d) => d.telegramUserId === userId);
  return found ? { ...found } : null;
}

export function memSetDonorAvailability(
  phone: string,
  isAvailable: boolean,
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  found.isAvailable = isAvailable;
  if (isAvailable) found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memSetDonorTelegramId(
  phone: string,
  telegramUserId: string,
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  found.telegramUserId = telegramUserId;
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memUpdateDonorAlertPreferences(
  phone: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  if (prefs.isAvailable !== undefined) {
    found.isAvailable = prefs.isAvailable;
  }
  if (prefs.email !== undefined) {
    found.email = prefs.email ? prefs.email.trim().toLowerCase() : null;
  }
  if (prefs.emailOptIn !== undefined) {
    found.emailOptIn = Boolean(prefs.emailOptIn && found.email);
  }
  if (prefs.whatsappOptIn !== undefined) {
    found.whatsappOptIn = prefs.whatsappOptIn;
  }
  if (prefs.smsOptIn !== undefined) {
    found.smsOptIn = prefs.smsOptIn;
  }
  if (prefs.voiceOptIn !== undefined) {
    found.voiceOptIn = prefs.voiceOptIn;
  }
  if (prefs.alertsPaused !== undefined) {
    found.alertsPaused = prefs.alertsPaused;
  }
  if (prefs.dailyAlertCap !== undefined) {
    found.dailyAlertCap = prefs.dailyAlertCap;
  }
  if (prefs.quietHoursStart !== undefined) {
    found.quietHoursStart = prefs.quietHoursStart;
  }
  if (prefs.quietHoursEnd !== undefined) {
    found.quietHoursEnd = prefs.quietHoursEnd;
  }
  if (prefs.predictiveOptIn !== undefined) {
    found.predictiveOptIn = prefs.predictiveOptIn;
  }
  if (prefs.alertPlatform !== undefined) {
    found.alertPlatform = prefs.alertPlatform;
  }
  if (prefs.alertDistricts !== undefined) {
    found.alertDistricts = prefs.alertDistricts;
  }
  if (prefs.alertBloodGroups !== undefined) {
    found.alertBloodGroups = prefs.alertBloodGroups;
  }
  if (prefs.availabilitySchedule !== undefined) {
    found.availabilitySchedule = normalizeSchedule(prefs.availabilitySchedule);
    found.availabilityUpdatedAt = new Date().toISOString();
  }
  return { ...found };
}

export function memUpdateDonorAlertPreferencesById(
  id: string,
  prefs: UpdateDonorAlertPreferencesInput,
): Donor | null {
  const found = getStore().donors.find((d) => d.id === id);
  if (!found) return null;
  if (prefs.isAvailable !== undefined) {
    found.isAvailable = prefs.isAvailable;
  }
  if (prefs.email !== undefined) {
    found.email = prefs.email ? prefs.email.trim().toLowerCase() : null;
  }
  if (prefs.emailOptIn !== undefined) {
    found.emailOptIn = Boolean(prefs.emailOptIn && found.email);
  }
  if (prefs.whatsappOptIn !== undefined) {
    found.whatsappOptIn = prefs.whatsappOptIn;
  }
  if (prefs.smsOptIn !== undefined) {
    found.smsOptIn = prefs.smsOptIn;
  }
  if (prefs.voiceOptIn !== undefined) {
    found.voiceOptIn = prefs.voiceOptIn;
  }
  if (prefs.alertsPaused !== undefined) {
    found.alertsPaused = prefs.alertsPaused;
  }
  if (prefs.dailyAlertCap !== undefined) {
    found.dailyAlertCap = prefs.dailyAlertCap;
  }
  if (prefs.quietHoursStart !== undefined) {
    found.quietHoursStart = prefs.quietHoursStart;
  }
  if (prefs.quietHoursEnd !== undefined) {
    found.quietHoursEnd = prefs.quietHoursEnd;
  }
  if (prefs.predictiveOptIn !== undefined) {
    found.predictiveOptIn = prefs.predictiveOptIn;
  }
  if (prefs.alertPlatform !== undefined) {
    found.alertPlatform = prefs.alertPlatform;
  }
  if (prefs.alertDistricts !== undefined) {
    found.alertDistricts = prefs.alertDistricts;
  }
  if (prefs.alertBloodGroups !== undefined) {
    found.alertBloodGroups = prefs.alertBloodGroups;
  }
  if (prefs.availabilitySchedule !== undefined) {
    found.availabilitySchedule = normalizeSchedule(prefs.availabilitySchedule);
    found.availabilityUpdatedAt = new Date().toISOString();
  }
  return { ...found };
}

export function memOptOutDonorEmail(phone: string, email: string): Donor | null {
  const targetEmail = email.trim().toLowerCase();
  const found = getStore().donors.find(
    (d) =>
      (d.phone === phone || d.waId === phone) &&
      (d.email ?? "").toLowerCase() === targetEmail,
  );
  if (!found) return null;
  found.emailOptIn = false;
  return { ...found };
}

export function memConfirmDonorEligibility(
  phone: string,
  screening?: { age?: number | null; weightKg?: number | null; healthOk?: boolean | null },
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  if (screening?.age !== undefined) found.age = screening.age;
  if (screening?.weightKg !== undefined) found.weightKg = screening.weightKg;
  if (screening?.healthOk !== undefined) found.healthOk = screening.healthOk;
  found.eligibilityConfirmedAt = new Date().toISOString();
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memMarkDonorDonated(phone: string): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  if (found.lastDonatedAt) {
    const days = (Date.now() - new Date(found.lastDonatedAt).getTime()) / 86_400_000;
    if (days < 90) {
      found.cooldownViolationCount = (found.cooldownViolationCount ?? 0) + 1;
    }
  }
  found.lastDonatedAt = new Date().toISOString();
  found.donationCount = (found.donationCount ?? 0) + 1;
  found.fulfillmentCount = (found.fulfillmentCount ?? 0) + 1;
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memMarkDonorPhoneVerified(phone: string): void {
  const found = getStore().donors.find(
    (d) => (d.phone === phone || d.waId === phone) && !d.phoneVerified,
  );
  if (found) found.phoneVerified = true;
}

export function memSetDonorVisibility(
  phone: string,
  publicListed: boolean,
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  found.publicListed = publicListed;
  found.visibilityPromptedAt = new Date().toISOString();
  return { ...found };
}

export function memSetDonorAvailabilityById(
  id: string,
  isAvailable: boolean,
): Donor | null {
  const found = getStore().donors.find((d) => d.id === id);
  if (!found) return null;
  found.isAvailable = isAvailable;
  if (isAvailable) found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memMarkDonorDonatedById(id: string): Donor | null {
  const found = getStore().donors.find((d) => d.id === id);
  if (!found) return null;
  if (found.lastDonatedAt) {
    const days = (Date.now() - new Date(found.lastDonatedAt).getTime()) / 86_400_000;
    if (days < 90) {
      found.cooldownViolationCount = (found.cooldownViolationCount ?? 0) + 1;
    }
  }
  found.lastDonatedAt = new Date().toISOString();
  found.donationCount = (found.donationCount ?? 0) + 1;
  found.fulfillmentCount = (found.fulfillmentCount ?? 0) + 1;
  found.lastConfirmedAt = new Date().toISOString();
  return { ...found };
}

export function memSetDonorVisibilityById(
  id: string,
  publicListed: boolean,
): Donor | null {
  const found = getStore().donors.find((d) => d.id === id);
  if (!found) return null;
  found.publicListed = publicListed;
  found.visibilityPromptedAt = new Date().toISOString();
  return { ...found };
}

export function memGetDonorById(id: string): Donor | null {
  const found = getStore().donors.find((d) => d.id === id);
  return found ? { ...found } : null;
}

export function memDeactivateStaleDonors(now: Date = new Date()): number {
  const cutoff = now.getTime() - DONOR_FRESHNESS.deactivateAfterDays * 86_400_000;
  let count = 0;
  for (const donor of getStore().donors) {
    if (!donor.isAvailable) continue;
    const confirmed = Date.parse(donor.lastConfirmedAt ?? donor.createdAt);
    if (Number.isFinite(confirmed) && confirmed < cutoff) {
      donor.isAvailable = false;
      count += 1;
    }
  }
  return count;
}

export function memListReengagementCandidates(
  limit = 50,
  now: number = Date.now(),
): ReengagementCandidate[] {
  if (limit <= 0) return [];
  return getStore()
    .donors.filter((donor) => isDueForReengagement(donor, now))
    .sort((a, b) => {
      const aConfirmed = Date.parse(a.lastConfirmedAt ?? a.createdAt);
      const bConfirmed = Date.parse(b.lastConfirmedAt ?? b.createdAt);
      return aConfirmed - bConfirmed;
    })
    .slice(0, limit)
    .map((donor) => {
      const channels: ReengagementCandidate["channels"] = [];
      if (
        donor.whatsappOptIn &&
        donor.waId &&
        !donor.waId.startsWith("tg:") &&
        !donor.waId.startsWith("web:")
      ) {
        channels.push("WHATSAPP");
      }
      if (donor.waId?.startsWith("tg:") || donor.telegramUserId) {
        channels.push("TELEGRAM");
      }
      if (donor.discordUserId) {
        channels.push("DISCORD");
      }
      return {
        phone: donor.phone,
        waId: donor.waId,
        telegramUserId: donor.telegramUserId ?? null,
        discordUserId: donor.discordUserId ?? null,
        channels,
      };
    })
    .filter((candidate) => candidate.channels.length > 0);
}

export function memMarkDonorReengagementSent(
  phone: string,
  now: number = Date.now(),
): Donor | null {
  const found = getStore().donors.find(
    (d) => d.phone === phone || d.waId === phone,
  );
  if (!found) return null;
  found.reengagementSentAt = new Date(now).toISOString();
  return { ...found };
}

export function memGetSession(waId: string): WhatsAppSession | null {
  const session = getStore().sessions.get(waId);
  return session
    ? { ...session, draftPayload: { ...session.draftPayload } }
    : null;
}

export function memSaveSession(
  waId: string,
  intent: WhatsAppSession["currentIntent"],
  draftPayload: Record<string, unknown>,
): void {
  getStore().sessions.set(waId, {
    waId,
    currentIntent: intent,
    draftPayload: draftPayload ?? {},
    updatedAt: new Date().toISOString(),
  });
}

export function memClearSession(waId: string): void {
  getStore().sessions.delete(waId);
}

export function memLogMessage(
  waId: string,
  direction: MessageLog["direction"],
  body: string,
): void {
  const store = getStore();
  store.messages.unshift({
    id: makeId(),
    waId,
    direction,
    body,
    createdAt: new Date().toISOString(),
  });
  if (store.messages.length > 500) {
    store.messages.length = 500;
  }
}

export function memClaimWhatsAppMessage(messageId: string): boolean {
  const store = getStore();
  const key = messageId.slice(0, 120);
  const cutoff = Date.now() - 7 * 86400_000;
  for (const [id, ts] of store.webhookDeliveries) {
    if (ts < cutoff) store.webhookDeliveries.delete(id);
  }
  if (store.webhookDeliveries.has(key)) return false;
  store.webhookDeliveries.set(key, Date.now());
  return true;
}

export function memExpireStale(): ExpiredRequestInfo[] {
  const now = Date.now();
  const expired: ExpiredRequestInfo[] = [];
  for (const r of getStore().requests) {
    if (r.status === "ACTIVE" && new Date(r.expiresAt).getTime() <= now) {
      expired.push({
        shortCode: r.shortCode,
        requesterWaId: r.requesterWaId,
        contactPhone: r.contactPhone,
      });
      r.status = "EXPIRED";
      const offered = new Set(
        getStore()
          .donorAlerts.filter(
            (a) => a.requestId === r.id && a.donorResponse === "OFFERED",
          )
          .map((a) => a.phone),
      );
      for (const phone of offered) {
        const donor = getStore().donors.find(
          (d) => d.phone === phone || d.waId === phone,
        );
        if (donor) donor.noShowCount = (donor.noShowCount ?? 0) + 1;
      }
      memCloseContactRelaysForRequest(r.id);
      r.patientName = null;
      r.notes = null;
      r.contactPhone = "purged";
      r.requesterWaId = null;
      r.hospitalConfirmationTokenHash = null;
      r.hospitalConfirmationExpiresAt = null;
      memReleaseBankStockReservation(r.shortCode);
    }
  }
  return expired;
}

export function memClaimRenewalReminders(
  limit = 50,
  now = Date.now(),
  channels: { whatsapp?: boolean; telegram?: boolean } = {},
): RenewalReminder[] {
  const allowWhatsApp = channels.whatsapp ?? true;
  const allowTelegram = channels.telegram ?? true;
  const dueBefore = now + 2 * 3600_000;
  const reminders: RenewalReminder[] = [];
  const due = getStore()
    .requests.filter((r) => {
      const expires = Date.parse(r.expiresAt);
      const isTelegram = Boolean(r.requesterWaId?.startsWith("tg:"));
      const claimActive =
        Boolean(r.renewalClaimExpiresAt) &&
        Date.parse(r.renewalClaimExpiresAt as string) > now;
      return (
        r.status === "ACTIVE" &&
        expires > now &&
        expires <= dueBefore &&
        !r.renewalReminderSentAt &&
        !claimActive &&
        (isTelegram ? allowTelegram : allowWhatsApp)
      );
    })
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt))
    .slice(0, Math.min(200, Math.max(1, limit)));

  for (const request of due) {
    const token = randomBytes(32).toString("hex");
    request.renewalClaimExpiresAt = new Date(now + 10 * 60_000).toISOString();
    request.renewTokenHash = createHash("sha256").update(token).digest("hex");
    reminders.push({
      id: request.id,
      shortCode: request.shortCode,
      requesterWaId: request.requesterWaId,
      contactPhone: request.contactPhone,
      expiresAt: request.expiresAt,
      token,
    });
  }
  return reminders;
}

export function memMarkRenewalReminderSent(
  id: string,
  token: string,
): boolean {
  const tokenHash = createHash("sha256").update(token.trim()).digest("hex");
  const request = getStore().requests.find(
    (r) =>
      r.id === id &&
      r.renewTokenHash === tokenHash &&
      !r.renewalReminderSentAt,
  );
  if (!request) return false;
  request.renewalReminderSentAt = new Date().toISOString();
  request.renewalClaimExpiresAt = null;
  return true;
}

export function memReleaseRenewalReminder(id: string, token: string): void {
  const tokenHash = createHash("sha256").update(token.trim()).digest("hex");
  const request = getStore().requests.find(
    (r) =>
      r.id === id &&
      r.renewTokenHash === tokenHash &&
      !r.renewalReminderSentAt,
  );
  if (!request) return;
  request.renewalClaimExpiresAt = null;
  request.renewTokenHash = null;
}

export function memRenewRequestByToken(
  code: string,
  token: string,
): BloodRequest | null {
  const normalized = code.trim().toUpperCase();
  const trimmed = token.trim();
  if (!trimmed) return null;
  const tokenHash = createHash("sha256").update(trimmed).digest("hex");
  const found = getStore().requests.find(
    (r) =>
      r.shortCode.toUpperCase() === normalized &&
      r.status === "ACTIVE" &&
      r.renewTokenHash === tokenHash,
  );
  if (!found) return null;

  const current = Date.parse(found.expiresAt);
  found.expiresAt = new Date(
    Math.max(Number.isFinite(current) ? current : 0, Date.now()) +
      REQUEST_TTL_HOURS * 3600_000,
  ).toISOString();
  found.renewTokenHash = null;
  found.renewedAt = new Date().toISOString();
  return normalizeRequest(found);
}

export function memListAlertCandidates(
  request: BloodRequest,
  limit: number,
  options: { widen?: boolean } = {},
): AlertCandidate[] {
  const widen = options.widen === true;
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];
  const cooldownCutoff = Date.now() - 90 * 86400_000;
  const smsConfigured = isSmsConfigured();
  const voiceConfigured = isVoiceConfigured();
  const hosp = hospitalCoordinates(request.hospitalName, request.district);

  const filtered = getStore()
    .donors.filter((d) => {
      if (isStaleDonor(d.lastConfirmedAt ?? d.createdAt, Date.now())) return false;
      const districts = d.alertDistricts ?? [];
      const districtOk =
        districts.length > 0
          ? districts.includes(request.district)
          : d.district === request.district;
      if (widen ? districtOk : !districtOk) return false;
      if (
        widen &&
        getStore().donorAlerts.some(
          (a) => a.requestId === request.id && a.phone === d.phone,
        )
      ) {
        return false;
      }
      if (!isEligibleDonor(d)) return false;
      if (donorReliabilityTier(d) === "watch") return false;
      if (d.alertsPaused) return false;
      const quietHour = isQuietHour(d.quietHoursStart, d.quietHoursEnd, new Date());
      if (quietHour) return false;
      const alertCap = d.dailyAlertCap ?? 5;
      const todayStart = new Date();
      todayStart.setUTCHours(0, 0, 0, 0);
      const sentToday = getStore()
        .donorAlerts.filter(
          (a) => a.phone === d.phone && new Date(a.createdAt).getTime() >= todayStart.getTime(),
        ).length;
      if (sentToday >= alertCap) return false;
      if (
        !d.whatsappOptIn &&
        !(smsConfigured && d.smsOptIn) &&
        !(voiceConfigured && d.voiceOptIn)
      )
        return false;
      if (!groups.includes(d.bloodGroup)) return false;
      if (d.phone === request.contactPhone) return false;
            if (
        d.lastDonatedAt &&
        new Date(d.lastDonatedAt).getTime() > cooldownCutoff
      ) {
        return false;
      }
      const prefGroups = d.alertBloodGroups ?? [];
      if (prefGroups.length > 0 && !prefGroups.includes(request.bloodGroup)) {
        return false;
      }
      return true;
    });


  const withDistance = filtered.map((d) => {
    let distance: number | null = null;
    if (
      d.locationConsent &&
      typeof d.locationLat === "number" &&
      typeof d.locationLng === "number" &&
      hosp
    ) {
      distance = haversineKm(
        { lat: d.locationLat, lng: d.locationLng },
        hosp,
      );
    }
    return { donor: d, distance };
  });

  const scheduleAtMs = Date.parse(request.createdAt);
  const scheduleAt = Number.isFinite(scheduleAtMs)
    ? new Date(scheduleAtMs)
    : new Date();
  const scheduleFiltered = applyScheduleFilter(
    withDistance,
    (item) => item.donor.availabilitySchedule ?? [],
    scheduleAt,
  );

  scheduleFiltered.sort((a, b) => {
    const aHas = a.distance !== null;
    const bHas = b.distance !== null;
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    if (aHas && bHas && a.distance !== b.distance) {
      return (a.distance as number) - (b.distance as number);
    }
    const aScore = donorReliabilityScore(a.donor);
    const bScore = donorReliabilityScore(b.donor);
    if (Math.abs(aScore - bScore) > 0.001) {
      return bScore - aScore;
    }
    const aResponseTime =
      a.donor.avgResponseTimeMs ?? a.donor.responseTimeMs ?? null;
    const bResponseTime =
      b.donor.avgResponseTimeMs ?? b.donor.responseTimeMs ?? null;
    if (aResponseTime != null && bResponseTime != null && aResponseTime !== bResponseTime) {
      return aResponseTime - bResponseTime;
    }
    if (aResponseTime != null && bResponseTime == null) return -1;
    if (aResponseTime == null && bResponseTime != null) return 1;
    if (!a.donor.lastDonatedAt && b.donor.lastDonatedAt) return -1;
    if (a.donor.lastDonatedAt && !b.donor.lastDonatedAt) return 1;
    if (a.donor.lastDonatedAt && b.donor.lastDonatedAt) {
      const diff = a.donor.lastDonatedAt.localeCompare(b.donor.lastDonatedAt);
      if (diff !== 0) return diff;
    }
    return a.donor.createdAt.localeCompare(b.donor.createdAt);
  });

  // Limit donors, not transports, so a multi-platform donor is reached on
  // every linked platform.
  const selectedDonors = scheduleFiltered.slice(0, limit);

  const candidates: AlertCandidate[] = [];
  for (const { donor: d } of selectedDonors) {
    const pref = d.alertPlatform;
    const include = (platform: DonorAlertChannel) =>
      !pref || pref === platform;
    const platforms: DonorAlertChannel[] = [];
    if (
      include("WHATSAPP") &&
      d.whatsappOptIn &&
      d.waId &&
      !d.waId.startsWith("tg:") &&
      !d.waId.startsWith("web:")
    ) {
      platforms.push("WHATSAPP");
    }
    if (include("TELEGRAM") && (d.waId?.startsWith("tg:") || d.telegramUserId)) {
      platforms.push("TELEGRAM");
    }
    if (include("DISCORD") && d.discordUserId) {
      platforms.push("DISCORD");
    }
    if (include("SMS") && smsConfigured && d.smsOptIn) {
      platforms.push("SMS");
    }
    if (include("VOICE") && voiceConfigured && d.voiceOptIn) {
      platforms.push("VOICE");
    }
    for (const channel of platforms) {
      candidates.push({
        phone: d.phone,
        waId:
          channel === "TELEGRAM"
            ? d.waId?.startsWith("tg:")
              ? d.waId
              : d.telegramUserId
              ? `tg:${d.telegramUserId}`
              : null
            : d.waId,
        discordUserId: d.discordUserId ?? null,
        bloodGroup: d.bloodGroup,
        district: d.district,
        channel,
      });
    }
  }

  return candidates;
}

export function memListDonorWebAlerts(
  phone: string,
  limit = 20,
): DonorWebAlert[] {
  if (limit <= 0) return [];
  const store = getStore();
  const donor = store.donors.find((d) => d.phone === phone);
  if (!donor || !donor.isAvailable) return [];
  if (isStaleDonor(donor.lastConfirmedAt ?? donor.createdAt, Date.now())) {
    return [];
  }

  const now = Date.now();
  const cooldownCutoff = now - 90 * 86400_000;
  if (
    donor.lastDonatedAt &&
    new Date(donor.lastDonatedAt).getTime() > cooldownCutoff
  ) {
    return [];
  }

  const recipientGroups = compatibleRecipientGroups(donor.bloodGroup);
  const districts = donor.alertDistricts ?? [];
  const preferredGroups = donor.alertBloodGroups ?? [];

  return store.requests
    .filter((request) => {
      if (request.status !== "ACTIVE") return false;
      if (new Date(request.expiresAt).getTime() <= now) return false;
      if (request.contactPhone === donor.phone) return false;
      if (!recipientGroups.includes(request.bloodGroup)) return false;
      const districtOk =
        districts.length > 0
          ? districts.includes(request.district)
          : request.district === donor.district;
      if (!districtOk) return false;
      if (
        preferredGroups.length > 0 &&
        !preferredGroups.includes(request.bloodGroup)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((request) => ({
      shortCode: request.shortCode,
      bloodGroup: request.bloodGroup,
      unitsNeeded: request.unitsNeeded,
      urgency: request.urgency,
      hospitalName: request.hospitalName,
      city: request.city,
      district: request.district,
      createdAt: request.createdAt,
      expiresAt: request.expiresAt,
    }));
}

export function memListEmailAlertCandidates(
  request: BloodRequest,
  limit: number,
): EmailAlertCandidate[] {
  const groups = COMPATIBLE_GROUPS[request.bloodGroup] ?? [];
  if (groups.length === 0 || limit <= 0) return [];
  const cooldownCutoff = Date.now() - 90 * 86400_000;

  const matching = getStore()
    .donors.filter((d) => {
      const districts = d.alertDistricts ?? [];
      const districtOk =
        districts.length > 0
          ? districts.includes(request.district)
          : d.district === request.district;
      if (!districtOk) return false;
      if (!d.isAvailable) return false;
      if (!d.emailOptIn || !d.email) return false;
      if (memIsEmailSuppressed(d.email)) return false;
      if (!groups.includes(d.bloodGroup)) return false;
      if (d.phone === request.contactPhone) return false;
      if (
        d.lastDonatedAt &&
        new Date(d.lastDonatedAt).getTime() > cooldownCutoff
      ) {
        return false;
      }
      const prefGroups = d.alertBloodGroups ?? [];
      if (prefGroups.length > 0 && !prefGroups.includes(request.bloodGroup)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (!a.lastDonatedAt && b.lastDonatedAt) return -1;
      if (a.lastDonatedAt && !b.lastDonatedAt) return 1;
      if (a.lastDonatedAt && b.lastDonatedAt) {
        const diff = a.lastDonatedAt.localeCompare(b.lastDonatedAt);
        if (diff !== 0) return diff;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });

  const scheduleAtMs = Date.parse(request.createdAt);
  const scheduleAt = Number.isFinite(scheduleAtMs)
    ? new Date(scheduleAtMs)
    : new Date();
  const scheduleFiltered = applyScheduleFilter(
    matching,
    (d) => d.availabilitySchedule ?? [],
    scheduleAt,
  );

  return scheduleFiltered.slice(0, limit).map((d) => ({
    phone: d.phone,
    email: d.email as string,
    bloodGroup: d.bloodGroup,
    district: d.district,
  }));
}

export function memClaimDonorEmailAlerts(
  requestId: string,
  targets: Array<{ phone: string; email: string }>,
): string[] {
  const store = getStore();
  const claimed: string[] = [];
  const now = new Date().toISOString();
  for (const target of targets) {
    const exists = store.donorEmailAlerts.some(
      (a) => a.requestId === requestId && a.email === target.email,
    );
    if (!exists) {
      store.donorEmailAlerts.push({
        id: makeId(),
        requestId,
        phone: target.phone,
        email: target.email,
        status: "SENT",
        messageId: null,
        error: null,
        createdAt: now,
      });
      claimed.push(target.email);
    }
  }
  return claimed;
}

export function memMarkDonorEmailAlert(
  requestId: string,
  email: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
): void {
  const row = getStore().donorEmailAlerts.find(
    (a) => a.requestId === requestId && a.email === email,
  );
  if (!row) return;
  row.status = ok ? "SENT" : "FAILED";
  row.error = error?.slice(0, 500) ?? null;
  if (messageId) row.messageId = messageId.slice(0, 160);
}

export function memGetEmailAlertDeliverySummary(): EmailAlertDeliverySummary {
  const alerts = getStore().donorEmailAlerts;
  let sent = 0;
  let failed = 0;
  for (const a of alerts) {
    if (a.status === "SENT") sent += 1;
    else failed += 1;
  }
  return { total: alerts.length, sent, failed };
}

export function memClaimDonorAlerts(
  requestId: string,
  targets: Array<{ phone: string; channel: DonorAlertChannel }>,
): Array<{ phone: string; channel: DonorAlertChannel }> {
  const store = getStore();
  const claimed: Array<{ phone: string; channel: DonorAlertChannel }> = [];
  const now = new Date().toISOString();
  for (const target of targets) {
    const exists = store.donorAlerts.some(
      (a) =>
        a.requestId === requestId &&
        a.phone === target.phone &&
        a.channel === target.channel,
    );
    if (!exists) {
      store.donorAlerts.push({
        id: makeId(),
        requestId,
        phone: target.phone,
        status: "SENT",
        error: null,
        channel: target.channel,
        createdAt: now,
        messageId: null,
        deliveryStatus: null,
        deliveryError: null,
        deliveryUpdatedAt: null,
        donorResponse: null,
        respondedAt: null,
        checkedInAt: null,
        checkInProofFileName: null,
        retryCount: 0,
        lastRetryAt: null,
        lastRetryError: null,
      });
      claimed.push({ phone: target.phone, channel: target.channel });
    }
  }
  return claimed;
}

export function memClaimAlertDispatch(key: string): boolean {
  const store = getStore();
  if (store.alertDispatchKeys.includes(key)) return false;
  store.alertDispatchKeys.push(key);
  return true;
}

export function memMarkDonorAlert(
  requestId: string,
  phone: string,
  ok: boolean,
  error?: string,
  messageId?: string | null,
  channel?: DonorAlertChannel,
  retry?: boolean,
): void {
  const row = getStore().donorAlerts.find(
    (a) =>
      a.requestId === requestId &&
      a.phone === phone &&
      (channel === undefined || a.channel === channel),
  );
  if (!row) return;
  row.status = ok ? "SENT" : "FAILED";
  row.error = error?.slice(0, 500) ?? null;
  if (messageId) row.messageId = messageId.slice(0, 120);
  if (channel) row.channel = channel;
  if (retry) {
    row.retryCount += 1;
    row.lastRetryAt = new Date().toISOString();
    row.lastRetryError = error?.slice(0, 500) ?? null;
  }
  if (ok) {
    if (channel === "TELEGRAM" || channel === "DISCORD") {
      row.deliveryStatus = "sent";
      row.deliveryError = null;
      row.deliveryUpdatedAt = new Date().toISOString();
    } else {
      row.deliveryStatus = null;
      row.deliveryError = null;
      row.deliveryUpdatedAt = null;
    }
  } else if (channel === "TELEGRAM" || channel === "DISCORD") {
    row.deliveryStatus = "failed";
    row.deliveryError = error?.slice(0, 160) ?? null;
    row.deliveryUpdatedAt = new Date().toISOString();
  }
}

export function memRecordDonorResponse(
  requestId: string,
  phone: string,
  response: "OFFERED" | "DECLINED",
): boolean {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const row = getStore().donorAlerts.find(
    (a) => a.requestId === requestId && a.phone === normalized,
  );
  if (!row) return false;
  const wasOffered = row.donorResponse === "OFFERED";
  const responseTimeMs =
    response === "OFFERED" && !wasOffered && row.createdAt
      ? Math.max(0, Date.now() - new Date(row.createdAt).getTime())
      : null;
  row.donorResponse = response;
  row.respondedAt = new Date().toISOString();
  if (response === "OFFERED" && !wasOffered) {
    memRecordDonorOffer(normalized);
    if (responseTimeMs !== null) {
      const donor = getStore().donors.find(
        (d) => d.phone === normalized || d.waId === normalized,
      );
      if (donor) {
        donor.responseTimeMs = responseTimeMs;
        const count = donor.responseCount ?? 0;
        const avg = donor.avgResponseTimeMs ?? 0;
        donor.responseCount = count + 1;
        donor.avgResponseTimeMs = Math.round(
          (avg * count + responseTimeMs) / (count + 1),
        );
      }
    }
  }
  return true;
}

export function memRecordDonorCheckIn(
  requestId: string,
  phone: string,
  status: "AT_HOSPITAL" | "DONATED",
  proofFileName: string | null = null,
): boolean {
  const normalized = normalizePhone(phone) ?? phone.trim();
  let row = getStore().donorAlerts.find(
    (a) => a.requestId === requestId && a.phone === normalized,
  );
  if (!row) {
    row = {
      id: makeId(),
      requestId,
      phone: normalized,
      status: "SENT",
      error: null,
      channel: "WHATSAPP",
      createdAt: new Date().toISOString(),
      messageId: null,
      deliveryStatus: null,
      deliveryError: null,
      deliveryUpdatedAt: null,
      donorResponse: status === "DONATED" ? "OFFERED" : null,
      respondedAt: status === "DONATED" ? new Date().toISOString() : null,
      checkedInAt: new Date().toISOString(),
      checkInProofFileName: proofFileName,
      retryCount: 0,
      lastRetryAt: null,
      lastRetryError: null,
    };
    getStore().donorAlerts.push(row);
    return true;
  }
  if (!row.checkedInAt) row.checkedInAt = new Date().toISOString();
  if (proofFileName) row.checkInProofFileName = proofFileName;
  if (status === "DONATED") {
    row.donorResponse = "OFFERED";
    if (!row.respondedAt) row.respondedAt = new Date().toISOString();
  }
  return true;
}

export function memRecordDonorOffer(phone: string): void {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const donor = getStore().donors.find(
    (d) => d.phone === normalized || d.waId === normalized,
  );
  if (donor) {
    donor.offerCount = (donor.offerCount ?? 0) + 1;
  }
}

export function memRecordDonorFulfillment(phone: string): void {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const donor = getStore().donors.find(
    (d) =>
      d.phone === phone ||
      d.phone === normalized ||
      d.waId === phone ||
      d.waId === normalized,
  );
  if (donor) {
    donor.fulfillmentCount = (donor.fulfillmentCount ?? 0) + 1;
  }
}

export function memRecordDonorNoShow(phone: string): void {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const donor = getStore().donors.find(
    (d) =>
      d.phone === phone ||
      d.phone === normalized ||
      d.waId === phone ||
      d.waId === normalized,
  );
  if (donor) {
    donor.noShowCount = (donor.noShowCount ?? 0) + 1;
    donor.lastNoShowAt = new Date().toISOString();
  }
}

export function memRecordDonorCooldownViolation(phone: string): void {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const donor = getStore().donors.find(
    (d) => d.phone === normalized || d.waId === normalized,
  );
  if (donor) donor.cooldownViolationCount = (donor.cooldownViolationCount ?? 0) + 1;
}

export function memGetDonorAlertByMessageId(
  messageId: string,
): { requestId: string; phone: string } | null {
  const row = getStore().donorAlerts.find((a) => a.messageId === messageId);
  return row ? { requestId: row.requestId, phone: row.phone } : null;
}

export function memMarkDonorAlertPendingConfirmation(
  requestId: string,
  phone: string,
): void {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const row = getStore().donorAlerts.find(
    (a) => a.requestId === requestId && a.phone === normalized,
  );
  if (row) {
    row.donorResponse = "PENDING";
    row.respondedAt = new Date().toISOString();
  }
}

export function memGetLatestPendingConfirmationAlertForDonor(phone: string) {
  const store = getStore();
  const normalized = normalizePhone(phone) ?? phone.trim();
  const candidates = store.donorAlerts
    .filter((a) => {
      if (a.phone === normalized) return a.donorResponse === "PENDING";
      const donor = store.donors.find((d) => d.phone === a.phone);
      return (
        (normalizePhone(donor?.waId ?? "") ?? donor?.waId?.trim()) ===
          normalized && a.donorResponse === "PENDING"
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  for (const alert of candidates) {
    const req = store.requests.find((r) => r.id === alert.requestId);
    if (!req) continue;
    if (resolveRequestStatus(req.status, req.expiresAt) !== "ACTIVE") continue;
    return {
      requestId: alert.requestId,
      phone: alert.phone,
      messageId: alert.messageId,
      shortCode: req.shortCode,
      requesterWaId: req.requesterWaId,
      contactPhone: req.contactPhone,
      bloodGroup: req.bloodGroup,
      hospitalName: req.hospitalName,
      city: req.city,
    };
  }
  return null;
}

export function memGetLatestActiveAlertForDonor(phone: string) {
  const store = getStore();
  const normalized = normalizePhone(phone) ?? phone.trim();
  const candidates = store.donorAlerts
    .filter((a) => {
      if (a.phone === normalized) return true;
      // A Telegram donor replies from a chat id, not from their phone.
      const donor = store.donors.find((d) => d.phone === a.phone);
      return (normalizePhone(donor?.waId ?? "") ?? donor?.waId?.trim()) === normalized;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  for (const alert of candidates) {
    const req = store.requests.find((r) => r.id === alert.requestId);
    if (!req) continue;
    if (resolveRequestStatus(req.status, req.expiresAt) !== "ACTIVE") continue;
    return {
      requestId: alert.requestId,
      phone: alert.phone,
      messageId: alert.messageId,
      shortCode: req.shortCode,
      requesterWaId: req.requesterWaId,
      contactPhone: req.contactPhone,
      bloodGroup: req.bloodGroup,
      hospitalName: req.hospitalName,
      city: req.city,
    };
  }
  return null;
}

export function memListDonorResponses(
  requestId: string,
): Array<{ phone: string; respondedAt: string | null }> {
  return getStore()
    .donorAlerts.filter(
      (a) => a.requestId === requestId && a.donorResponse === "OFFERED",
    )
    .sort((a, b) => (a.respondedAt ?? "").localeCompare(b.respondedAt ?? ""))
    .map((a) => ({ phone: a.phone, respondedAt: a.respondedAt }));
}

export function memCountDonorResponses(requestId: string): number {
  return getStore().donorAlerts.filter(
    (a) => a.requestId === requestId && a.donorResponse === "OFFERED",
  ).length;
}

export function memCreateDonorOffer(input: {
  requestId: string;
  donorName: string;
  etaMinutes: number;
}): { id: string; createdAt: string } {
  const offer = {
    id: makeId(),
    requestId: input.requestId,
    donorName: input.donorName.trim(),
    etaMinutes: input.etaMinutes,
    createdAt: new Date().toISOString(),
  };
  getStore().donorOffers.push(offer);
  return { id: offer.id, createdAt: offer.createdAt };
}

export function memCountDonorOffers(requestId: string): number {
  return getStore().donorOffers.filter((o) => o.requestId === requestId).length;
}

export function memListDonorOffers(
  requestId: string,
): Array<{ donorName: string; etaMinutes: number; createdAt: string }> {
  return getStore()
    .donorOffers.filter((o) => o.requestId === requestId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((o) => ({
      donorName: o.donorName,
      etaMinutes: o.etaMinutes,
      createdAt: o.createdAt,
    }));
}

export function memGetRequestById(id: string): BloodRequest | null {
  const found = getStore().requests.find((r) => r.id === id);
  return found ? normalizeRequest(found) : null;
}

export function memRecordWhatsAppDelivery(input: {
  messageId: string;
  status: string;
  error: string | null;
  occurredAt: string;
}): boolean {
  const row = getStore().donorAlerts.find(
    (a) => a.messageId === input.messageId,
  );
  if (!row) return false;
  if (
    row.deliveryUpdatedAt &&
    row.deliveryUpdatedAt > input.occurredAt
  ) {
    return false;
  }
  row.deliveryStatus = input.status.slice(0, 12);
  row.deliveryError = input.error?.slice(0, 160) ?? null;
  row.deliveryUpdatedAt = input.occurredAt;
  return true;
}

export function memGetAlertDeliverySummary(): AlertDeliverySummary {
  const alerts = getStore().donorAlerts;
  let tracked = 0;
  let sent = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let pending = 0;
  let lastFailure: { error: string | null; at: string } | null = null;

  for (const a of alerts) {
    if (a.messageId !== null) tracked += 1;
    if (a.deliveryStatus === "sent") sent += 1;
    else if (a.deliveryStatus === "delivered") delivered += 1;
    else if (a.deliveryStatus === "read") read += 1;
    else if (a.deliveryStatus === "failed") {
      failed += 1;
      if (
        a.deliveryUpdatedAt &&
        (!lastFailure || a.deliveryUpdatedAt > lastFailure.at)
      ) {
        lastFailure = { error: a.deliveryError, at: a.deliveryUpdatedAt };
      }
    } else if (a.messageId !== null) {
      pending += 1;
    }
  }

  return { tracked, sent, delivered, read, failed, pending, lastFailure };
}

export function memGetRequestAlertDelivery(requestId: string): AlertDeliverySummary {
  const alerts = getStore().donorAlerts.filter((a) => a.requestId === requestId);
  let tracked = 0;
  let sent = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let pending = 0;
  let lastFailure: { error: string | null; at: string } | null = null;

  for (const a of alerts) {
    if (a.messageId !== null) tracked += 1;
    if (a.deliveryStatus === "sent") sent += 1;
    else if (a.deliveryStatus === "delivered") delivered += 1;
    else if (a.deliveryStatus === "read") read += 1;
    else if (a.deliveryStatus === "failed") {
      failed += 1;
      if (a.deliveryUpdatedAt && (!lastFailure || a.deliveryUpdatedAt > lastFailure.at)) {
        lastFailure = { error: a.deliveryError, at: a.deliveryUpdatedAt };
      }
    } else if (a.messageId !== null) {
      pending += 1;
    }
    // Count initial send failures even before a Meta status callback.
    if (a.status === "FAILED" && a.messageId === null) failed += 0;
  }
  // Also treat rows that never reached Meta as failed when their send status is FAILED.
  const sendFailed = alerts.filter((a) => a.status === "FAILED").length;
  if (sendFailed > failed) failed = sendFailed;

  const byChannel: Partial<Record<DonorAlertChannel, ChannelDeliveryCounts>> = {};
  for (const channel of ["WHATSAPP", "TELEGRAM", "DISCORD"] as DonorAlertChannel[]) {
    const channelAlerts = alerts.filter((a) => a.channel === channel);
    let cTracked = 0;
    let cSent = 0;
    let cFailed = 0;
    let cPending = 0;
    for (const a of channelAlerts) {
      if (a.messageId !== null) cTracked += 1;
      if (a.deliveryStatus === "sent") cSent += 1;
      else if (a.deliveryStatus === "failed") cFailed += 1;
      else if (a.messageId !== null && a.deliveryStatus === null) cPending += 1;
    }
    const cSendFailed = channelAlerts.filter((a) => a.status === "FAILED").length;
    if (cSendFailed > cFailed) cFailed = cSendFailed;
    byChannel[channel] = { tracked: cTracked, sent: cSent, failed: cFailed, pending: cPending };
  }

  return { tracked, sent, delivered, read, failed, pending, lastFailure, byChannel };
}

export function memListFailedDonorAlerts(
  limit = 50,
  filters?: {
    channel?: DonorAlertChannel | "ALL";
    from?: string;
    to?: string;
    state?: "all" | "failed" | "retryable";
  },
): FailedDonorAlert[] {
  const store = getStore();
  const retryLimit = Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3);
  const fromDate = filters?.from ? new Date(filters.from) : null;
  const toDate = filters?.to ? new Date(filters.to) : null;
  const rows = store.donorAlerts
    .filter((a) => a.status === "FAILED" || a.deliveryStatus === "failed")
    .filter((a) => !filters?.channel || filters.channel === "ALL" || a.channel === filters.channel)
    .filter((a) => {
      if (fromDate && !Number.isNaN(fromDate.getTime()) && a.createdAt < fromDate.toISOString()) return false;
      if (toDate && !Number.isNaN(toDate.getTime()) && a.createdAt > toDate.toISOString()) return false;
      return true;
    })
    .filter((a) => {
      if (filters?.state !== "retryable") return true;
      const req = store.requests.find((r) => r.id === a.requestId);
      return (
        !!req &&
        resolveRequestStatus(req.status, req.expiresAt) === "ACTIVE" &&
        a.retryCount < retryLimit
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);

  return rows.map((a) => {
    const req = store.requests.find((r) => r.id === a.requestId);
    return {
      requestId: a.requestId,
      shortCode: req?.shortCode ?? null,
      requestStatus: req ? resolveRequestStatus(req.status, req.expiresAt) : null,
      phone: a.phone,
      channel: a.channel,
      error: a.error,
      deliveryStatus: a.deliveryStatus,
      deliveryError: a.deliveryError,
      retryCount: a.retryCount,
      lastRetryError: a.lastRetryError,
      createdAt: a.createdAt,
    };
  });
}

export function memListDonorAlerts(
  limit = 100,
  filters?: {
    channel?: DonorAlertChannel | "ALL";
    status?: "ALL" | "SENT" | "FAILED" | "PENDING";
    from?: string;
    to?: string;
  },
): DonorAlertDelivery[] {
  const store = getStore();
  const fromDate = filters?.from ? new Date(filters.from) : null;
  const toDate = filters?.to ? new Date(filters.to) : null;
  const rows = store.donorAlerts
    .filter((a) => !filters?.channel || filters.channel === "ALL" || a.channel === filters.channel)
    .filter((a) => !filters?.status || filters.status === "ALL" || a.status === filters.status)
    .filter((a) => {
      if (fromDate && !Number.isNaN(fromDate.getTime()) && a.createdAt < fromDate.toISOString()) return false;
      if (toDate && !Number.isNaN(toDate.getTime()) && a.createdAt > toDate.toISOString()) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);

  return rows.map((a) => {
    const req = store.requests.find((r) => r.id === a.requestId);
    return {
      requestId: a.requestId,
      shortCode: req?.shortCode ?? null,
      requestStatus: req ? resolveRequestStatus(req.status, req.expiresAt) : null,
      phone: a.phone,
      channel: a.channel,
      status: a.status,
      error: a.error,
      deliveryStatus: a.deliveryStatus,
      deliveryError: a.deliveryError,
      retryCount: a.retryCount,
      lastRetryError: a.lastRetryError,
      createdAt: a.createdAt,
    };
  });
}

export function memListRetryableDonorAlerts(limit = 50) {
  const store = getStore();
  const results: Array<{
    requestId: string;
    shortCode: string;
    phone: string;
    waId: string | null;
    discordUserId: string | null;
    bloodGroup: string;
    component?: string;
    unitsNeeded: number;
    hospitalName: string;
    city: string;
    origin: string;
    district: string;
    channel: DonorAlertChannel;
  }> = [];

  const retryLimit = Number(process.env.DONOR_ALERT_RETRY_LIMIT ?? 3);
  const sorted = store.donorAlerts
    .filter(
      (a) =>
        (a.status === "FAILED" || a.deliveryStatus === "failed") &&
        a.retryCount < retryLimit,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  for (const a of sorted) {
    if (results.length >= limit) break;
    const req = store.requests.find((r) => r.id === a.requestId);
    if (!req || resolveRequestStatus(req.status, req.expiresAt) !== "ACTIVE") {
      continue;
    }
    const donor = store.donors.find((d) => d.phone === a.phone);
    results.push({
      requestId: a.requestId,
      shortCode: req.shortCode,
      phone: a.phone,
      waId: donor?.waId ?? null,
      discordUserId: donor?.discordUserId ?? null,
      bloodGroup: req.bloodGroup,
      component: req.component ?? "WHOLE_BLOOD",
      unitsNeeded: req.unitsNeeded,
      hospitalName: req.hospitalName,
      city: req.city,
      district: req.district,
      origin: "",
      channel: a.channel,
    });
  }
  return results;
}

export function memRecordAbuseReport(input: AbuseReportInput): boolean {
  const store = getStore();
  const code = input.shortCode.toUpperCase();
  const exists = store.abuseReports.some(
    (r) => r.shortCode.toUpperCase() === code && r.reporterKey === input.reporterKey,
  );
  if (exists) return false;
  store.abuseReports.push({
    id: makeId(),
    requestId: input.requestId,
    shortCode: code,
    reason: input.reason,
    details: input.details?.slice(0, 500) ?? null,
    reporterPhone: input.reporterPhone,
    reporterKey: input.reporterKey,
    createdAt: new Date().toISOString(),
  });
  return true;
}

export function memCountAbuseReports(shortCode: string): number {
  const code = shortCode.toUpperCase();
  const keys = new Set(
    getStore()
      .abuseReports.filter((r) => r.shortCode.toUpperCase() === code)
      .map((r) => r.reporterKey),
  );
  return keys.size;
}

export function memCancelForAbuse(shortCode: string): boolean {
  const code = shortCode.toUpperCase();
  const req = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === code && r.status === "ACTIVE",
  );
  if (!req) return false;
  req.status = "CANCELLED";
  return true;
}

export function memListAbuseReports(
  shortCode?: string,
  limit = 100,
): AbuseReportRow[] {
  const code = shortCode?.toUpperCase();
  return getStore()
    .abuseReports.filter((r) => !code || r.shortCode.toUpperCase() === code)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
    .map((r) => ({
      shortCode: r.shortCode,
      reason: r.reason,
      details: r.details,
      reporterPhone: r.reporterPhone,
      createdAt: r.createdAt,
    }));
}

export function memGetStats() {
  const store = getStore();
  const normalized = store.requests.map(normalizeRequest);
  const activeRequests = normalized.filter((r) => r.status === "ACTIVE").length;
  const criticalRequests = normalized.filter(
    (r) => r.status === "ACTIVE" && r.urgency === "CRITICAL",
  ).length;
  const closedRequests = normalized.filter((r) => r.status !== "ACTIVE").length;
  const expiredRequests = normalized.filter((r) => r.status === "EXPIRED").length;
  const fulfilledTotal = normalized.filter(
    (r) => r.status === "FULFILLED",
  ).length;
  const donors = store.donors.length;
  const availableDonors = store.donors.filter((d) => isReadyDonor(d)).length;
  const districtsCovered = new Set(normalized.map((r) => r.district)).size;

  return {
    activeRequests,
    criticalRequests,
    closedRequests,
    expiredRequests,
    donors,
    availableDonors,
    districtsCovered,
    fulfilledTotal,
  };
}

type MemAnalyticsFilter = { from?: string; to?: string; district?: string };

function inAnalyticsFilter(
  createdAt: string,
  district: string,
  filter: MemAnalyticsFilter,
): boolean {
  const day = createdAt.slice(0, 10);
  if (filter.from && day < filter.from) return false;
  if (filter.to && day > filter.to) return false;
  if (filter.district && district !== filter.district) return false;
  return true;
}

export function memGetAnalytics(filter: MemAnalyticsFilter = {}) {
  const store = getStore();
  const requests = store.requests
    .map(normalizeRequest)
    .filter((r) => inAnalyticsFilter(r.createdAt, r.district, filter));
  const donors = store.donors.filter((d) =>
    inAnalyticsFilter(d.createdAt, d.district, filter),
  );
  const fulfilled = requests.filter(
    (r) => r.status === "FULFILLED" && r.fulfilledAt,
  );
  const durations = fulfilled.map((r) =>
    Math.max(0, Date.parse(r.fulfilledAt as string) - Date.parse(r.createdAt)),
  );
  const averageMinutes =
    durations.length > 0
      ? Math.round(
          durations.reduce((sum, value) => sum + value, 0) /
            durations.length /
            60_000,
        )
      : null;
  const firstOfferMinutes: number[] = [];
  for (const request of requests) {
    const offers = store.donorOffers.filter(
      (offer) => offer.requestId === request.id,
    );
    if (offers.length === 0) continue;
    const firstOfferAt = offers.reduce(
      (earliest, offer) =>
        offer.createdAt < earliest ? offer.createdAt : earliest,
      offers[0].createdAt,
    );
    firstOfferMinutes.push(
      Math.max(0, Date.parse(firstOfferAt) - Date.parse(request.createdAt)) /
        60_000,
    );
  }
  firstOfferMinutes.sort((a, b) => a - b);
  const requestsWithOffer = firstOfferMinutes.length;
  const averageFirstOffer =
    requestsWithOffer > 0
      ? firstOfferMinutes.reduce((sum, value) => sum + value, 0) /
        requestsWithOffer
      : null;
  const medianFirstOffer =
    requestsWithOffer === 0
      ? null
      : requestsWithOffer % 2 === 1
        ? firstOfferMinutes[(requestsWithOffer - 1) / 2]
        : (firstOfferMinutes[requestsWithOffer / 2 - 1] +
            firstOfferMinutes[requestsWithOffer / 2]) /
          2;
  const within30 = firstOfferMinutes.filter((value) => value <= 30).length;
  const p90FirstOffer =
    requestsWithOffer === 0
      ? null
      : firstOfferMinutes[
          Math.min(
            requestsWithOffer - 1,
            Math.ceil(requestsWithOffer * 0.9) - 1,
          )
        ];
  const totalOffers = store.donorOffers.filter((offer) =>
    requests.some((request) => request.id === offer.requestId),
  ).length;
  const now = Date.now();
  const active = requests.filter(
    (r) => r.status === "ACTIVE" && Date.parse(r.expiresAt) > now,
  ).length;
  const expired = requests.filter(
    (r) =>
      r.status === "EXPIRED" ||
      (r.status === "ACTIVE" && Date.parse(r.expiresAt) <= now),
  ).length;

  return {
    requests: {
      total: requests.length,
      active,
      fulfilled: fulfilled.length,
      expired,
      cancelled: requests.filter((r) => r.status === "CANCELLED").length,
    },
    outcomes: {
      arranged: requests.filter((r) => r.outcome === "ARRANGED").length,
      notArranged: requests.filter((r) => r.outcome === "NOT_ARRANGED").length,
    },
    donors: {
      total: donors.length,
      available: donors.filter((d) => isReadyDonor(d)).length,
      donations: donors.reduce((sum, d) => sum + (d.donationCount ?? 0), 0),
    },
    averageFulfillmentMinutes: averageMinutes,
    responseTime: {
      requestsWithOffer,
      averageMinutesToFirstOffer:
        averageFirstOffer === null ? null : Math.round(averageFirstOffer),
      medianMinutesToFirstOffer:
        medianFirstOffer === null ? null : Math.round(medianFirstOffer),
      p90MinutesToFirstOffer:
        p90FirstOffer === null ? null : Math.round(p90FirstOffer),
      within30Minutes: within30,
      within30MinutesPercent:
        requestsWithOffer > 0
          ? Math.round((within30 / requestsWithOffer) * 100)
          : null,
    },
    offers: {
      total: totalOffers,
      perRequest:
        requests.length > 0
          ? Math.round((totalOffers / requests.length) * 100) / 100
          : null,
    },
  };
}

function memBreakdown(
  requests: BloodRequest[],
  key: "district" | "bloodGroup" | "urgency",
): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const request of requests) {
    const name = request[key];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 20);
}

export function memGetAnalyticsBreakdowns(filter: MemAnalyticsFilter = {}) {
  const requests = getStore()
    .requests.map(normalizeRequest)
    .filter((r) => inAnalyticsFilter(r.createdAt, r.district, filter));
  return {
    byDistrict: memBreakdown(requests, "district"),
    byBloodGroup: memBreakdown(requests, "bloodGroup"),
    byUrgency: memBreakdown(requests, "urgency"),
  };
}

export function memGetDonorRegistrationTrend(
  days = 30,
  filter: MemAnalyticsFilter = {},
): Array<{ date: string; count: number }> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const counts = new Map<string, number>();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    counts.set(d.toISOString().slice(0, 10), 0);
  }

  for (const donor of getStore().donors) {
    if (!inAnalyticsFilter(donor.createdAt, donor.district, filter)) continue;
    const dayKey = donor.createdAt.slice(0, 10);
    if (counts.has(dayKey)) {
      counts.set(dayKey, (counts.get(dayKey) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries()).map(([date, count]) => ({ date, count }));
}

export function memGetFulfilledTrend(
  days = 30,
  filter: MemAnalyticsFilter = {},
): Array<{ date: string; count: number }> {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const counts = new Map<string, number>();

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    counts.set(d.toISOString().slice(0, 10), 0);
  }

  for (const r of getStore().requests) {
    if (r.status !== "FULFILLED" || !r.fulfilledAt) continue;
    if (!inAnalyticsFilter(r.createdAt, r.district, filter)) continue;
    const dayKey = r.fulfilledAt.slice(0, 10);
    if (counts.has(dayKey)) {
      counts.set(dayKey, (counts.get(dayKey) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries()).map(([date, count]) => ({ date, count }));
}

export function memIsVerifiedHospital(name: string, district: string): boolean {
  return getStore().verifiedHospitals.some(
    (h) =>
      h.name.toLowerCase() === name.trim().toLowerCase() &&
      h.district.toLowerCase() === district.trim().toLowerCase(),
  );
}

export function memListVerifiedHospitals(): Array<{
  id: string;
  name: string;
  district: string;
  createdAt: string;
}> {
  return [...getStore().verifiedHospitals].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function memAddVerifiedHospital(
  name: string,
  district: string,
): { id: string; name: string; district: string; createdAt: string } {
  const store = getStore();
  const existing = store.verifiedHospitals.find(
    (h) =>
      h.name.toLowerCase() === name.trim().toLowerCase() &&
      h.district.toLowerCase() === district.trim().toLowerCase(),
  );
  if (existing) return { ...existing };
  const created = {
    id: makeId(),
    name: name.trim(),
    district: district.trim(),
    countryCode: getActiveCountryPack().code,
    createdAt: new Date().toISOString(),
  };
  store.verifiedHospitals.push(created);
  return { ...created };
}

export function memRemoveVerifiedHospital(id: string): boolean {
  const store = getStore();
  const idx = store.verifiedHospitals.findIndex((h) => h.id === id);
  if (idx === -1) return false;
  store.verifiedHospitals.splice(idx, 1);
  return true;
}

function hashCode(code: string, phone: string): string {
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

export function memIssuePhoneOtp(
  phone: string,
): { code: string; expiresAt: string } {
  const p = normalizePhone(phone) || phone.trim();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const hash = hashCode(code, p);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const store = getStore();
  // Invalidate outstanding unverified codes for this number.
  store.phoneVerifications = store.phoneVerifications.filter(
    (r) => !(r.phone === p && r.verifiedAt === null),
  );
  const created = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    phone: p,
    codeHash: hash,
    expiresAt,
    attempts: 0,
    verifiedAt: null,
    createdAt: new Date().toISOString(),
  };
  store.phoneVerifications.push(created);
  return { code, expiresAt };
}

export function memVerifyPhoneOtp(
  phone: string,
  code: string,
): { ok: boolean; reason?: string } {
  const store = getStore();
  const p = normalizePhone(phone) || phone.trim();
  const rows = store.phoneVerifications
    .filter((r) => r.phone === p)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const row = rows[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  if (hashCode(code.trim(), p) !== row.codeHash) {
    return { ok: false, reason: "invalid-code" };
  }
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}

export function memMarkPhoneVerified(phone: string): void {
  const p = normalizePhone(phone) || phone.trim();
  const now = new Date().toISOString();
  getStore().phoneVerifications.push({
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    phone: p,
    codeHash: "telegram",
    expiresAt: now,
    attempts: 0,
    verifiedAt: now,
    createdAt: now,
  });
}

export function memIsPhoneVerified(phone: string): boolean {
  const p = normalizePhone(phone) || phone.trim();
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return getStore().phoneVerifications.some(
    (r) =>
      r.phone === p &&
      r.verifiedAt !== null &&
      new Date(r.verifiedAt).getTime() > cutoff,
  );
}

export function memListBloodBanks(): MemoryBloodBank[] {
  return [...getStore().bloodBanks];
}

export function memAddBloodBank(input: {
  name: string;
  district: string;
  city: string;
  address: string;
  phone: string;
  phoneAlt?: string | null;
  hours?: string | null;
  countryCode?: string;
}): MemoryBloodBank {
  const bank: MemoryBloodBank = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: input.name.trim(),
    district: input.district.trim(),
    city: input.city.trim(),
    address: input.address.trim(),
    phone: input.phone.trim(),
    phoneAlt: input.phoneAlt?.trim() || null,
    hours: input.hours?.trim() || null,
    countryCode: input.countryCode ?? getActiveCountryPack().code,
    status: "PENDING",
    submittedAt: new Date().toISOString(),
    reviewedAt: null,
  };
  getStore().bloodBanks.push(bank);
  return { ...bank };
}

export function memApproveBloodBank(id: string): boolean {
  const bank = getStore().bloodBanks.find(
    (b) => b.id === id && b.status === "PENDING",
  );
  if (!bank) return false;
  bank.status = "APPROVED";
  bank.reviewedAt = new Date().toISOString();
  return true;
}

export function memAddSponsorReport(input: {
  method: string;
  amount?: number | null;
  donorName?: string | null;
  message?: string | null;
  reportedOn: string;
}): MemorySponsorReport {
  const report: MemorySponsorReport = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    method: input.method,
    amount: input.amount ?? null,
    donorName: input.donorName?.trim() || null,
    message: input.message?.trim() || null,
    reportedOn: input.reportedOn,
    status: "PENDING",
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  };
  getStore().sponsorReports.push(report);
  return { ...report };
}

export function memListSponsorReports(
  status?: MemorySponsorReport["status"],
): MemorySponsorReport[] {
  const all = [...getStore().sponsorReports];
  const filtered = status ? all.filter((r) => r.status === status) : all;
  return filtered.sort((a, b) => b.reportedOn.localeCompare(a.reportedOn));
}

export function memApproveSponsorReport(id: string): boolean {
  const report = getStore().sponsorReports.find(
    (r) => r.id === id && r.status === "PENDING",
  );
  if (!report) return false;
  report.status = "APPROVED";
  report.reviewedAt = new Date().toISOString();
  return true;
}

export function memHideSponsorReport(id: string): boolean {
  const report = getStore().sponsorReports.find(
    (r) => r.id === id && r.status !== "HIDDEN",
  );
  if (!report) return false;
  report.status = "HIDDEN";
  report.reviewedAt = new Date().toISOString();
  return true;
}

export function memAddSupporterNameRequest(input: {
  currentName: string;
  newName?: string | null;
  reason?: string | null;
}): MemorySupporterNameRequest {
  const request: MemorySupporterNameRequest = {
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    currentName: input.currentName.trim(),
    newName: input.newName?.trim() || null,
    reason: input.reason?.trim() || null,
    status: "PENDING",
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  };
  getStore().supporterNameRequests.push(request);
  return { ...request };
}

export function memListSupporterNameRequests(
  status?: MemorySupporterNameRequest["status"],
): MemorySupporterNameRequest[] {
  const all = [...getStore().supporterNameRequests];
  const filtered = status ? all.filter((r) => r.status === status) : all;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function memDoneSupporterNameRequest(id: string): boolean {
  const request = getStore().supporterNameRequests.find(
    (r) => r.id === id && r.status === "PENDING",
  );
  if (!request) return false;
  request.status = "DONE";
  request.reviewedAt = new Date().toISOString();
  return true;
}

export function memIssueEmailOtp(email: string): {
  code: string;
  expiresAt: string;
} {
  const e = email.trim().toLowerCase();
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const store = getStore();
  store.emailVerifications = store.emailVerifications.filter(
    (r) => !(r.email === e && r.verifiedAt === null),
  );
  store.emailVerifications.push({
    id: `mem-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    email: e,
    codeHash: hashCode(code, e),
    expiresAt,
    attempts: 0,
    verifiedAt: null,
    createdAt: new Date().toISOString(),
  });
  return { code, expiresAt };
}

export function memVerifyEmailOtp(
  email: string,
  code: string,
): { ok: boolean; reason?: string } {
  const store = getStore();
  const e = email.trim().toLowerCase();
  const row = store.emailVerifications
    .filter((r) => r.email === e)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!row) return { ok: false, reason: "no-code" };
  if (row.attempts >= 5) return { ok: false, reason: "too-many-attempts" };
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  row.attempts += 1;
  if (hashCode(code.trim(), e) !== row.codeHash) {
    return { ok: false, reason: "invalid-code" };
  }
  row.verifiedAt = new Date().toISOString();
  return { ok: true };
}

export function memIsEmailVerified(email: string): boolean {
  const e = email.trim().toLowerCase();
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return getStore().emailVerifications.some(
    (r) =>
      r.email === e &&
      r.verifiedAt !== null &&
      new Date(r.verifiedAt).getTime() > cutoff,
  );
}

export function memListPhoneVerifications(phone: string): Array<{
  id: string;
  phone: string;
  expiresAt: string;
  attempts: number;
  verifiedAt: string | null;
  createdAt: string;
}> {
  return getStore()
    .phoneVerifications.filter((r) => r.phone === (normalizePhone(phone) || phone.trim()))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      id: r.id,
      phone: r.phone,
      expiresAt: r.expiresAt,
      attempts: r.attempts,
      verifiedAt: r.verifiedAt,
      createdAt: r.createdAt,
    }));
}

// --- Contact relay helpers (masked donor/requester coordination) ---

export interface ContactRelay {
  id: string;
  code: string;
  requestId: string;
  donorPhone: string;
  donorWaId: string | null;
  requesterWaId: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
}

function makeRelayCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function memCreateContactRelay(input: {
  requestId: string;
  donorPhone: string;
  donorWaId?: string | null;
  requesterWaId?: string | null;
}): ContactRelay {
  const store = getStore();
  const existing = store.contactRelays.find(
    (r) =>
      r.requestId === input.requestId &&
      r.donorPhone === input.donorPhone &&
      r.status === "OPEN",
  );
  if (existing) {
    return {
      id: existing.id,
      code: existing.code,
      requestId: existing.requestId,
      donorPhone: existing.donorPhone,
      donorWaId: existing.donorWaId,
      requesterWaId: existing.requesterWaId,
      status: existing.status,
      createdAt: existing.createdAt,
    };
  }
  const codes = new Set(store.contactRelays.map((r) => r.code));
  let code = makeRelayCode();
  while (codes.has(code)) code = makeRelayCode();
  const created: MemoryContactRelay = {
    id: makeId(),
    code,
    requestId: input.requestId,
    donorPhone: input.donorPhone,
    donorWaId: input.donorWaId ?? null,
    requesterWaId: input.requesterWaId ?? null,
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };
  store.contactRelays.push(created);
  return {
    id: created.id,
    code: created.code,
    requestId: created.requestId,
    donorPhone: created.donorPhone,
    donorWaId: created.donorWaId,
    requesterWaId: created.requesterWaId,
    status: created.status,
    createdAt: created.createdAt,
  };
}

export function memGetContactRelayByCode(code: string): ContactRelay | null {
  memCloseStaleRelays();
  const normalized = code.trim().toUpperCase();
  const found = getStore().contactRelays.find(
    (r) => r.code.toUpperCase() === normalized,
  );
  if (!found) return null;
  return {
    id: found.id,
    code: found.code,
    requestId: found.requestId,
    donorPhone: found.donorPhone,
    donorWaId: found.donorWaId,
    requesterWaId: found.requesterWaId,
    status: found.status,
    createdAt: found.createdAt,
  };
}

export function memCloseContactRelaysForRequest(requestId: string): void {
  for (const r of getStore().contactRelays) {
    if (r.requestId === requestId) r.status = "CLOSED";
  }
}

export function memCloseContactRelay(relayId: string): void {
  const found = getStore().contactRelays.find((r) => r.id === relayId);
  if (found) found.status = "CLOSED";
}

export function memListContactRelaysForRequest(requestId: string): ContactRelay[] {
  return getStore()
    .contactRelays.filter((r) => r.requestId === requestId)
    .map((r) => ({
      id: r.id,
      code: r.code,
      requestId: r.requestId,
      donorPhone: r.donorPhone,
      donorWaId: r.donorWaId,
      requesterWaId: r.requesterWaId,
      status: r.status,
      createdAt: r.createdAt,
    }));
}

/** In-memory twin of the retention sweep, used by tests and local dev. */
export function memRecordRelayMessage(input: { relayId: string; senderWaId: string; body: string }): { id: string; count: number } {
  const store = getStore();
  const bodyHash = createHash("sha256").update(input.body).digest("hex");
  const created: MemoryRelayMessage = {
    id: makeId(),
    relayId: input.relayId,
    senderWaId: input.senderWaId,
    bodyHash,
    bodyLength: input.body.length,
    createdAt: new Date().toISOString(),
  };
  store.relayMessages.push(created);
  const count = store.relayMessages.filter((m) => m.relayId === input.relayId).length;
  return { id: created.id, count };
}

export function memCountRelayMessages(relayId: string): number {
  return getStore().relayMessages.filter((m) => m.relayId === relayId).length;
}

export function memCloseStaleRelays(now: Date = new Date()): number {
  const cutoff = now.getTime() - 7 * 86400_000;
  let count = 0;
  for (const relay of getStore().contactRelays) {
    if (relay.status !== "OPEN") continue;
    if (Date.parse(relay.createdAt) >= cutoff) continue;
    const lastMessage = getStore()
      .relayMessages.filter((m) => m.relayId === relay.id)
      .map((m) => Date.parse(m.createdAt))
      .sort((a, b) => b - a)[0];
    if (lastMessage !== undefined && lastMessage >= cutoff) continue;
    relay.status = "CLOSED";
    count += 1;
  }
  return count;
}

export function memPurgeExpiredData(now: Date = new Date()): PurgeSummary {
  const store = getStore();
  const cutoff = (days: number) => now.getTime() - days * 86_400_000;
  const before = (value: string | null | undefined, days: number) => {
    if (!value) return false;
    const time = Date.parse(value);
    return Number.isFinite(time) && time < cutoff(days);
  };

  let scrubbedRequests = 0;
  for (const request of store.requests) {
    if (
      request.status !== "ACTIVE" &&
      before(request.createdAt, RETENTION_DAYS.completedRequestPii) &&
      request.contactPhone !== "purged"
    ) {
      request.contactPhone = "purged";
      request.patientName = null;
      request.notes = null;
      request.requesterWaId = null;
      scrubbedRequests += 1;
    }
  }

  let scrubbedReports = 0;
  for (const report of store.abuseReports) {
    const needsScrub = report.reporterPhone !== null || report.details !== null;
    if (needsScrub && before(report.createdAt, RETENTION_DAYS.abuseReportPii)) {
      report.reporterPhone = null;
      report.details = null;
      scrubbedReports += 1;
    }
  }

  const phoneVerifications = store.phoneVerifications.length;
  store.phoneVerifications = store.phoneVerifications.filter(
    (row) => !before(row.createdAt, RETENTION_DAYS.phoneVerification),
  );

  let deletedWebhookDeliveries = 0;
  for (const [id, receivedAt] of store.webhookDeliveries) {
    if (receivedAt < cutoff(RETENTION_DAYS.webhookDelivery)) {
      store.webhookDeliveries.delete(id);
      deletedWebhookDeliveries += 1;
    }
  }

  const messages = store.messages.length;
  store.messages = store.messages.filter(
    (row) => !before(row.createdAt, RETENTION_DAYS.messageLog),
  );

  const relays = store.contactRelays.length;
  store.contactRelays = store.contactRelays.filter(
    (row) => !before(row.createdAt, RETENTION_DAYS.contactRelay),
  );
  const relayMessagesBefore = store.relayMessages.length;
  store.relayMessages = store.relayMessages.filter(
    (row) => !before(row.createdAt, RETENTION_DAYS.contactRelay),
  );

  const predictiveAlerts = store.predictiveAlerts.length;
  store.predictiveAlerts = store.predictiveAlerts.filter(
    (row) => !before(row.createdAt, RETENTION_DAYS.predictiveAlert),
  );

  const donors = store.donors.length;
  store.donors = store.donors.filter(
    (donor) =>
      donor.isAvailable ||
      !before(donor.createdAt, RETENTION_DAYS.inactiveDonor),
  );

  return {
    scrubbedRequests,
    scrubbedReports,
    deletedPhoneVerifications: phoneVerifications - store.phoneVerifications.length,
    deletedWebhookDeliveries,
    deletedMessageLogs: messages - store.messages.length,
    deletedContactRelays: relays - store.contactRelays.length,
    deletedPredictiveAlerts:
      predictiveAlerts - store.predictiveAlerts.length,
    deletedDonors: donors - store.donors.length,
  };
}

// --- Predictive demand alerts (forecast snapshots, candidates, metrics) ---

export function memListRequestHistoryForForecast(
  sinceIso: string,
): DemandHistoryPoint[] {
  const since = Date.parse(sinceIso);
  return getStore()
    .requests.filter((r) => Date.parse(r.createdAt) >= since)
    .map((r) => ({
      district: r.district,
      bloodGroup: r.bloodGroup,
      unitsNeeded: r.unitsNeeded,
      createdAt: r.createdAt,
    }));
}

export function memSaveDemandForecasts(
  forecasts: DemandForecast[],
): SavedDemandForecast[] {
  const store = getStore();
  const saved = forecasts.map((forecast) => ({ ...forecast, id: makeId() }));
  store.demandForecasts.push(...saved);
  return saved;
}

export function memListLatestDemandForecasts(
  limit = 100,
): SavedDemandForecast[] {
  const byCell = new Map<string, SavedDemandForecast>();
  for (const forecast of getStore().demandForecasts) {
    const key = `${forecast.district}|${forecast.bloodGroup}`;
    const existing = byCell.get(key);
    if (!existing || forecast.generatedAt >= existing.generatedAt) {
      byCell.set(key, forecast);
    }
  }
  return [...byCell.values()]
    .map((f) => ({ ...f }))
    .sort(
      (a, b) =>
        Number(b.isSpike) - Number(a.isSpike) ||
        b.spikeRatio - a.spikeRatio ||
        b.predictedRequests - a.predictedRequests,
    )
    .slice(0, Math.max(1, limit));
}

export function memListPredictiveCandidates(
  forecast: SavedDemandForecast,
  limit: number,
  caps: PredictiveAlertCaps = PREDICTIVE_ALERT_CAPS,
  now: number = Date.now(),
): PredictiveAlertCandidate[] {
  if (limit <= 0) return [];
  const store = getStore();
  const cooldownCutoff = now - 90 * 86_400_000;
  const intervalCutoff = now - caps.minIntervalDays * 86_400_000;
  const windowCutoff = now - caps.windowDays * 86_400_000;

  const sentAlertsFor = (phone: string) =>
    store.predictiveAlerts.filter(
      (a) => a.donorPhone === phone && a.status === "SENT",
    );

  const eligible = store.donors.filter((d) => {
    if (!d.predictiveOptIn) return false;
    if (!d.isAvailable) return false;
    if (isStaleDonor(d.lastConfirmedAt ?? d.createdAt, now)) return false;
    if (!canDonateTo(d.bloodGroup, forecast.bloodGroup)) return false;
    const districts = d.alertDistricts ?? [];
    const districtOk =
      districts.length > 0
        ? districts.includes(forecast.district)
        : d.district === forecast.district;
    if (!districtOk) return false;
    const prefGroups = d.alertBloodGroups ?? [];
    if (prefGroups.length > 0 && !prefGroups.includes(forecast.bloodGroup)) {
      return false;
    }
    if (
      d.lastDonatedAt &&
      new Date(d.lastDonatedAt).getTime() > cooldownCutoff
    ) {
      return false;
    }
    // Frequency caps: minimum interval, window maximum, one SENT alert per
    // donor per forecast snapshot. PENDING/FAILED claims stay eligible so a
    // crashed or failed send can be retried for the same snapshot.
    if (
      store.predictiveAlerts.some(
        (a) =>
          a.forecastId === forecast.id &&
          a.donorPhone === d.phone &&
          a.status === "SENT",
      )
    ) {
      return false;
    }
    const sent = sentAlertsFor(d.phone);
    if (sent.some((a) => Date.parse(a.createdAt) > intervalCutoff)) {
      return false;
    }
    if (
      sent.filter((a) => Date.parse(a.createdAt) > windowCutoff).length >=
      caps.maxPerWindow
    ) {
      return false;
    }
    return true;
  });

  eligible.sort((a, b) => {
    if (!a.lastDonatedAt && b.lastDonatedAt) return -1;
    if (a.lastDonatedAt && !b.lastDonatedAt) return 1;
    if (a.lastDonatedAt && b.lastDonatedAt) {
      const diff = a.lastDonatedAt.localeCompare(b.lastDonatedAt);
      if (diff !== 0) return diff;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });

  const candidates: PredictiveAlertCandidate[] = [];
  for (const d of eligible) {
    const pref = d.alertPlatform;
    const include = (platform: PredictiveChannel) => !pref || pref === platform;
    const base = {
      phone: d.phone,
      discordUserId: d.discordUserId ?? null,
      telegramUserId: d.telegramUserId ?? null,
      bloodGroup: d.bloodGroup,
      district: d.district,
    };
    if (
      include("WHATSAPP") &&
      d.whatsappOptIn &&
      d.waId &&
      !d.waId.startsWith("tg:") &&
      !d.waId.startsWith("web:")
    ) {
      candidates.push({ ...base, waId: d.waId, channel: "WHATSAPP" });
    }
    if (include("TELEGRAM") && (d.waId?.startsWith("tg:") || d.telegramUserId)) {
      candidates.push({
        ...base,
        waId: d.waId?.startsWith("tg:")
          ? d.waId
          : d.telegramUserId
            ? `tg:${d.telegramUserId}`
            : null,
        channel: "TELEGRAM",
      });
    }
    if (include("DISCORD") && d.discordUserId) {
      candidates.push({ ...base, waId: d.waId ?? null, channel: "DISCORD" });
    }
  }
  return candidates.slice(0, limit);
}

export function memClaimPredictiveAlerts(
  forecast: SavedDemandForecast,
  targets: Array<{ phone: string; channel: PredictiveChannel }>,
): Array<{ phone: string; channel: PredictiveChannel }> {
  const store = getStore();
  const claimed: Array<{ phone: string; channel: PredictiveChannel }> = [];
  const now = new Date().toISOString();
  const staleBefore = Date.now() - PREDICTIVE_CLAIM_STALE_MINUTES * 60_000;
  for (const target of targets) {
    const existing = store.predictiveAlerts.find(
      (a) =>
        a.forecastId === forecast.id &&
        a.donorPhone === target.phone &&
        a.channel === target.channel,
    );
    if (
      existing &&
      (existing.status === "FAILED" ||
        (existing.status === "PENDING" &&
          Date.parse(existing.createdAt) < staleBefore))
    ) {
      // Retry of a failed send, or a crashed sender's stale claim.
      existing.status = "PENDING";
      existing.error = null;
      existing.createdAt = now;
      claimed.push({ phone: target.phone, channel: target.channel });
    } else if (!existing) {
      store.predictiveAlerts.push({
        id: makeId(),
        forecastId: forecast.id,
        donorPhone: target.phone,
        district: forecast.district,
        bloodGroup: forecast.bloodGroup,
        channel: target.channel,
        status: "PENDING",
        error: null,
        donorResponse: null,
        respondedAt: null,
        checkedInAt: null,
        checkInProofFileName: null,
        createdAt: now,
      });
      claimed.push({ phone: target.phone, channel: target.channel });
    }
  }
  return claimed;
}

export function memMarkPredictiveAlert(
  forecastId: string,
  phone: string,
  channel: PredictiveChannel,
  ok: boolean,
  error?: string,
): void {
  const row = getStore().predictiveAlerts.find(
    (a) =>
      a.forecastId === forecastId &&
      a.donorPhone === phone &&
      a.channel === channel,
  );
  if (!row) return;
  row.status = ok ? "SENT" : "FAILED";
  row.error = error?.slice(0, 500) ?? null;
}

export function memRecordPredictiveResponse(
  phone: string,
  response: "OFFERED" | "DECLINED",
): boolean {
  const cutoff = Date.now() - PREDICTIVE_RESPONSE_WINDOW_DAYS * 86_400_000;
  const alerts = getStore().predictiveAlerts.filter(
    (a) =>
      a.donorPhone === phone &&
      a.status === "SENT" &&
      a.donorResponse === null &&
      Date.parse(a.createdAt) > cutoff,
  );
  const row = alerts.reduce<MemoryPredictiveAlert | undefined>(
    (newest, alert) =>
      !newest || Date.parse(alert.createdAt) >= Date.parse(newest.createdAt)
        ? alert
        : newest,
    undefined,
  );
  if (!row) return false;
  row.donorResponse = response;
  row.respondedAt = new Date().toISOString();
  return true;
}

export function memGetPredictiveAlertMetrics(): PredictiveAlertMetrics {
  const alerts = getStore().predictiveAlerts;
  const rate = (numerator: number, denominator: number) =>
    denominator <= 0 ? 0 : Math.round((numerator / denominator) * 1000) / 1000;

  let sent = 0;
  let failed = 0;
  let offered = 0;
  let declined = 0;
  const cells = new Map<
    string,
    PredictiveAlertMetrics["byDistrictBloodGroup"][number]
  >();
  for (const alert of alerts) {
    if (alert.status === "FAILED") failed += 1;
    if (alert.status !== "SENT") continue;
    sent += 1;
    const key = `${alert.district}|${alert.bloodGroup}`;
    const cell =
      cells.get(key) ??
      ({
        district: alert.district,
        bloodGroup: alert.bloodGroup,
        sent: 0,
        offered: 0,
        declined: 0,
        conversionRate: 0,
      } satisfies PredictiveAlertMetrics["byDistrictBloodGroup"][number]);
    cell.sent += 1;
    if (alert.donorResponse === "OFFERED") {
      offered += 1;
      cell.offered += 1;
    } else if (alert.donorResponse === "DECLINED") {
      declined += 1;
      cell.declined += 1;
    }
    cells.set(key, cell);
  }
  const byDistrictBloodGroup = [...cells.values()].sort(
    (a, b) =>
      a.district.localeCompare(b.district) ||
      a.bloodGroup.localeCompare(b.bloodGroup),
  );
  for (const cell of byDistrictBloodGroup) {
    cell.conversionRate = rate(cell.offered, cell.sent);
  }
  return {
    sent,
    failed,
    offered,
    declined,
    responded: offered + declined,
    conversionRate: rate(offered, sent),
    responseRate: rate(offered + declined, sent),
    byDistrictBloodGroup,
  };
}

export function memGetImpactBreakdowns(filter: MemAnalyticsFilter = {}): {
  byUrgency: Array<{
    name: string;
    requests: number;
    fulfilled: number;
    fulfilledSharePercent: number | null;
    requestsWithOffer: number;
    medianMinutesToFirstOffer: number | null;
    p90MinutesToFirstOffer: number | null;
    offersPerRequest: number | null;
  }>;
  byDistrict: Array<{
    name: string;
    requests: number;
    fulfilled: number;
    fulfilledSharePercent: number | null;
    requestsWithOffer: number;
    medianMinutesToFirstOffer: number | null;
    p90MinutesToFirstOffer: number | null;
    offersPerRequest: number | null;
  }>;
} {
  const requests = getStore()
    .requests.map(normalizeRequest)
    .filter((r) => inAnalyticsFilter(r.createdAt, r.district, filter));

  function groupBy(key: "urgency" | "district") {
    const groups = new Map<
      string,
      { requests: number; fulfilled: number; firstOffers: number[]; offers: number }
    >();
    for (const request of requests) {
      const name = key === "urgency" ? request.urgency : request.district;
      const group = groups.get(name) ?? {
        requests: 0,
        fulfilled: 0,
        firstOffers: [],
        offers: 0,
      };
      group.requests += 1;
      if (request.status === "FULFILLED") group.fulfilled += 1;
      const offers = getStore().donorOffers.filter(
        (offer) => offer.requestId === request.id,
      );
      group.offers += offers.length;
      if (offers.length > 0) {
        const firstOfferAt = offers.reduce(
          (earliest, offer) =>
            offer.createdAt < earliest ? offer.createdAt : earliest,
          offers[0].createdAt,
        );
        group.firstOffers.push(
          Math.max(
            0,
            Date.parse(firstOfferAt) - Date.parse(request.createdAt),
          ) / 60_000,
        );
      }
      groups.set(name, group);
    }

    return Array.from(groups.entries())
      .map(([name, group]) => {
        const sorted = [...group.firstOffers].sort((a, b) => a - b);
        const median =
          sorted.length === 0
            ? null
            : sorted.length % 2 === 1
              ? sorted[(sorted.length - 1) / 2]
              : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
        const p90 =
          sorted.length === 0
            ? null
            : sorted[
                Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.9) - 1)
              ];
        return {
          name,
          requests: group.requests,
          fulfilled: group.fulfilled,
          fulfilledSharePercent:
            group.requests > 0
              ? Math.round((group.fulfilled / group.requests) * 100)
              : null,
          requestsWithOffer: sorted.length,
          medianMinutesToFirstOffer:
            median === null ? null : Math.round(median),
          p90MinutesToFirstOffer: p90 === null ? null : Math.round(p90),
          offersPerRequest:
            group.requests > 0
              ? Math.round((group.offers / group.requests) * 100) / 100
              : null,
        };
      })
      .sort((a, b) => b.requests - a.requests || a.name.localeCompare(b.name))
      .slice(0, 20);
  }

  return {
    byUrgency: groupBy("urgency"),
    byDistrict: groupBy("district"),
  };
}

export function memCreateNoShowDispute(
  phone: string,
  donorId: string | null,
  reason: string | null,
): { id: string; createdAt: string } {
  const normalized = normalizePhone(phone) ?? phone.trim();
  const dispute = {
    id: makeId(),
    donorId,
    phone: normalized,
    reason,
    status: "PENDING" as const,
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
  getStore().noShowDisputes.push(dispute);
  return { id: dispute.id, createdAt: dispute.createdAt };
}

export function memListNoShowDisputes(
  status?: string,
): Array<{
  id: string;
  donorId: string | null;
  phone: string;
  reason: string | null;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
}> {
  const store = getStore();
  return store.noShowDisputes
    .filter((d) => !status || d.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((d) => ({
      id: d.id,
      donorId: d.donorId,
      phone: d.phone,
      reason: d.reason,
      status: d.status,
      createdAt: d.createdAt,
      resolvedAt: d.resolvedAt,
    }));
}

export function memResolveNoShowDispute(
  id: string,
  decision: "RESOLVED" | "REJECTED",
): boolean {
  const store = getStore();
  const dispute = store.noShowDisputes.find((d) => d.id === id);
  if (!dispute || dispute.status !== "PENDING") return false;
  dispute.status = decision;
  dispute.resolvedAt = new Date().toISOString();
  if (decision === "RESOLVED") {
    const donor = store.donors.find(
      (d) => d.phone === dispute.phone || d.waId === dispute.phone || d.id === dispute.donorId,
    );
    if (donor && (donor.noShowCount ?? 0) > 0) {
      donor.noShowCount = (donor.noShowCount ?? 0) - 1;
    }
  }
  return true;
}


export function memSubmitDonorFeedback(
  requestId: string,
  donorPhone: string,
  helpful: boolean,
): "saved" | "duplicate" | "error" {
  const store = getStore();
  const normalized = normalizePhone(donorPhone) ?? donorPhone.trim();
  const existing = store.donorFeedback.find(
    (f) => f.requestId === requestId && f.donorPhone === normalized,
  );
  if (existing) return "duplicate";
  store.donorFeedback.push({
    id: makeId(),
    requestId,
    donorPhone: normalized,
    helpful,
    createdAt: new Date().toISOString(),
  });
  if (helpful) {
    const donor = store.donors.find(
      (d) => d.phone === normalized || d.waId === normalized,
    );
    if (donor) donor.helpfulCount = (donor.helpfulCount ?? 0) + 1;
  }
  return "saved";
}


export function memRecordAdminAudit(entry: {
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}): void {
  const store = getStore();
  store.adminAuditLog.unshift({
    id: makeId(),
    at: entry.at,
    actor: entry.actor,
    action: entry.action,
    target: entry.target,
    metadata: entry.metadata,
  });
  if (store.adminAuditLog.length > 1000) store.adminAuditLog.length = 1000;
}

export function memListAdminAudit(limit = 200): Array<{
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string | null;
  metadata?: Record<string, unknown>;
}> {
  return getStore()
    .adminAuditLog.slice()
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, Math.max(1, limit))
    .map((entry) => ({ ...entry }));
}

export function memRecordRequestStatusChange(entry: {
  shortCode: string;
  requestId?: string | null;
  fromStatus?: string | null;
  toStatus: string;
  actor?: string | null;
  at?: string;
}): void {
  const store = getStore();
  store.requestStatusChanges.unshift({
    id: makeId(),
    at: entry.at ?? new Date().toISOString(),
    shortCode: entry.shortCode,
    requestId: entry.requestId ?? null,
    fromStatus: entry.fromStatus ?? null,
    toStatus: entry.toStatus,
    actor: entry.actor ?? null,
  });
  if (store.requestStatusChanges.length > 1000) store.requestStatusChanges.length = 1000;
}

export function memListRequestStatusChanges(
  shortCode: string,
  limit = 200,
): Array<{
  id: string;
  at: string;
  shortCode: string;
  requestId: string | null;
  fromStatus: string | null;
  toStatus: string;
  actor: string | null;
}> {
  const safeLimit = Math.min(1000, Math.max(1, limit));
  return getStore()
    .requestStatusChanges.filter(
      (entry) => entry.shortCode.toUpperCase() === shortCode.trim().toUpperCase(),
    )
    .slice()
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, safeLimit)
    .map((entry) => ({ ...entry }));
}


export function memUpsertDonorProof(input: {
  donorId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
}): void {
  const store = getStore();
  store.donorProofs = store.donorProofs.filter((p) => p.donorId !== input.donorId);
  store.donorProofs.push({
    id: makeId(),
    donorId: input.donorId,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    data: Buffer.from(input.data),
    uploadedAt: new Date().toISOString(),
    viewedAt: null,
  });
}

export function memGetDonorProof(donorId: string): MemoryDonorProof | null {
  const found = getStore().donorProofs.find((p) => p.donorId === donorId);
  return found ? { ...found, data: Buffer.from(found.data) } : null;
}

export function memDeleteDonorProof(donorId: string): boolean {
  const store = getStore();
  const before = store.donorProofs.length;
  store.donorProofs = store.donorProofs.filter((p) => p.donorId !== donorId);
  return store.donorProofs.length < before;
}

export function memDonorHasProof(donorId: string): boolean {
  return getStore().donorProofs.some((p) => p.donorId === donorId);
}

export function memListDonorProofs(): Array<Omit<MemoryDonorProof, "data">> {
  return getStore().donorProofs.map(({ data: _data, ...rest }) => ({ ...rest }));
}

export function memMarkDonorProofViewed(donorId: string): void {
  const found = getStore().donorProofs.find((p) => p.donorId === donorId);
  if (found) found.viewedAt = new Date().toISOString();
}


export function memSuppressDonorEmail(email: string, reason: string): number {
  const store = getStore();
  const normalized = email.trim().toLowerCase();
  const existing = store.emailSuppressions.find((s) => s.email === normalized);
  if (!existing) {
    store.emailSuppressions.push({
      email: normalized,
      reason,
      createdAt: new Date().toISOString(),
    });
  }
  let count = 0;
  for (const donor of store.donors) {
    if ((donor.email ?? "").toLowerCase() === normalized && donor.emailOptIn) {
      donor.emailOptIn = false;
      count += 1;
    }
  }
  return count;
}

export function memIsEmailSuppressed(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return getStore().emailSuppressions.some((s) => s.email === normalized);
}


export function memUpsertBloodBankStock(input: {
  bankId: string;
  bloodGroup: string;
  unitsAvailable: number;
  source?: string | null;
}): void {
  const store = getStore();
  const existing = store.bloodBankStock.find(
    (s) => s.bankId === input.bankId && s.bloodGroup === input.bloodGroup,
  );
  for (const row of store.bloodBankStock) {
    row.fallbackCount ??= 0;
    row.fulfilledCount ??= 0;
    row.reservedUnits ??= 0;
  }
  if (existing) {
    existing.unitsAvailable = Math.max(0, Math.round(input.unitsAvailable));
    existing.source = input.source ?? existing.source;
    existing.updatedAt = new Date().toISOString();
    return;
  }
  store.bloodBankStock.push({
    id: makeId(),
    bankId: input.bankId,
    bloodGroup: input.bloodGroup,
    unitsAvailable: Math.max(0, Math.round(input.unitsAvailable)),
    source: input.source ?? null,
    updatedAt: new Date().toISOString(),
    fallbackCount: 0,
    fulfilledCount: 0,
    reservedUnits: 0,
  });
}

export function memListBloodBankStock(): MemoryBloodBankStock[] {
  return [...getStore().bloodBankStock];
}


export function memRecordBloodBankFallback(
  bankId: string,
  bloodGroup: string,
): void {
  const row = getStore().bloodBankStock.find(
    (s) => s.bankId === bankId && s.bloodGroup === bloodGroup,
  );
  if (row) row.fallbackCount = (row.fallbackCount ?? 0) + 1;
}

export function memRecordBloodBankFulfillment(
  bankId: string,
  bloodGroup: string,
): void {
  const row = getStore().bloodBankStock.find(
    (s) => s.bankId === bankId && s.bloodGroup === bloodGroup,
  );
  if (row) row.fulfilledCount = (row.fulfilledCount ?? 0) + 1;
}

function memIsRequestBankEligible(r: BloodRequest): boolean {
  return r.status === "FULFILLED" || r.outcome === "ARRANGED";
}

export function memRecordRequestFulfilledBank(input: {
  code: string;
  bankId: string;
  bloodGroup: BloodGroup;
  unitsUsed: number;
}): boolean {
  memReleaseBankStockReservation(input.code);
  const store = getStore();
  const code = input.code.trim().toUpperCase();
  const found = store.requests.find(
    (r) => r.shortCode.toUpperCase() === code,
  );
  if (!found) return false;
  if (
    !Number.isInteger(input.unitsUsed) ||
    input.unitsUsed < 1 ||
    input.unitsUsed > found.unitsNeeded
  ) {
    return false;
  }
  const bank = store.bloodBanks.find(
    (b) =>
      b.id === input.bankId &&
      b.status === "APPROVED" &&
      b.district === found.district,
  );
  if (!bank) return false;
  const compatible = (COMPATIBLE_GROUPS[found.bloodGroup] ?? []) as string[];
  if (!compatible.includes(input.bloodGroup)) return false;
  const newRow = store.bloodBankStock.find(
    (s) => s.bankId === input.bankId && s.bloodGroup === input.bloodGroup,
  );
  if (!newRow) return false;
  const same =
    found.fulfilledBankId === input.bankId &&
    found.fulfilledBankGroup === input.bloodGroup;
  const oldUnits = found.fulfilledBankUnits ?? 0;
  const eligible = memIsRequestBankEligible(found);
  const reservedSame =
    found.reservedBankId === input.bankId &&
    found.reservedBankGroup === input.bloodGroup;
  if (same) {
    const restored = found.bankCreditedAt ? oldUnits : 0;
    if ((newRow.unitsAvailable ?? 0) + restored < input.unitsUsed) return false;
    if (found.bankCreditedAt) {
      newRow.unitsAvailable =
        (newRow.unitsAvailable ?? 0) + oldUnits - input.unitsUsed;
      found.fulfilledBankUnits = input.unitsUsed;
    } else if (eligible) {
      newRow.fulfilledCount = (newRow.fulfilledCount ?? 0) + 1;
      if (reservedSame) {
        newRow.reservedUnits = Math.max(
          0,
          (newRow.reservedUnits ?? 0) - input.unitsUsed,
        );
      } else {
        newRow.unitsAvailable = (newRow.unitsAvailable ?? 0) - input.unitsUsed;
      }
      found.fulfilledBankUnits = input.unitsUsed;
      found.bankCreditedAt = new Date().toISOString();
    } else {
      found.fulfilledBankUnits = input.unitsUsed;
    }
    if (reservedSame) {
      found.reservedBankId = null;
      found.reservedBankGroup = null;
      found.reservedBankUnits = null;
      found.bankReservedAt = null;
    }
    return true;
  }
  if ((newRow.unitsAvailable ?? 0) < input.unitsUsed) return false;
  if (
    found.bankCreditedAt &&
    found.fulfilledBankId &&
    found.fulfilledBankGroup
  ) {
    const oldRow = store.bloodBankStock.find(
      (s) =>
        s.bankId === found.fulfilledBankId &&
        s.bloodGroup === found.fulfilledBankGroup,
    );
    if (oldRow) {
      oldRow.fulfilledCount = Math.max(0, (oldRow.fulfilledCount ?? 0) - 1);
      oldRow.unitsAvailable = (oldRow.unitsAvailable ?? 0) + oldUnits;
    }
  }
  if (found.reservedBankId && found.reservedBankId !== input.bankId) {
    memReleaseBankStockReservation(found.shortCode);
  }
  found.fulfilledBankId = input.bankId;
  found.fulfilledBankGroup = input.bloodGroup;
  found.fulfilledBankUnits = input.unitsUsed;
  found.bankCreditedAt = null;
  if (eligible) {
    newRow.fulfilledCount = (newRow.fulfilledCount ?? 0) + 1;
    newRow.unitsAvailable = (newRow.unitsAvailable ?? 0) - input.unitsUsed;
    found.bankCreditedAt = new Date().toISOString();
  }
  return true;
}

export function memCreditRecordedBloodBankForRequest(code: string): void {
  const normalized = code.trim().toUpperCase();
  const store = getStore();
  const found = store.requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  if (
    !found ||
    !found.fulfilledBankId ||
    !found.fulfilledBankGroup ||
    found.bankCreditedAt ||
    !memIsRequestBankEligible(found)
  ) {
    return;
  }
  const row = store.bloodBankStock.find(
    (s) =>
      s.bankId === found.fulfilledBankId &&
      s.bloodGroup === found.fulfilledBankGroup,
  );
  if (!row) return;
  const reservedSame =
    found.reservedBankId === found.fulfilledBankId &&
    found.reservedBankGroup === found.fulfilledBankGroup;
  row.fulfilledCount = (row.fulfilledCount ?? 0) + 1;
  if (reservedSame) {
    row.reservedUnits = Math.max(
      0,
      (row.reservedUnits ?? 0) - (found.fulfilledBankUnits ?? 0),
    );
  } else {
    row.unitsAvailable = Math.max(
      0,
      (row.unitsAvailable ?? 0) - (found.fulfilledBankUnits ?? 0),
    );
  }
  found.bankCreditedAt = new Date().toISOString();
  if (reservedSame) {
    found.reservedBankId = null;
    found.reservedBankGroup = null;
    found.reservedBankUnits = null;
    found.bankReservedAt = null;
  }
}

export function memListRequestsAwaitingFulfilledBank(
  limit = 50,
): BloodRequest[] {
  const store = getStore();
  const timestamp = (r: BloodRequest) =>
    new Date(r.fulfilledAt ?? r.outcomeAt ?? r.escalatedAt ?? r.createdAt).getTime();
  return store.requests
    .filter((r) => !r.fulfilledBankId && memIsRequestBankEligible(r))
    .sort((a, b) => timestamp(b) - timestamp(a))
    .slice(0, Math.max(1, limit))
    .map(normalizeRequest);
}

export function memIssueHospitalConfirmation(
  code: string,
  ttlMs = 24 * 60 * 60 * 1000,
): string | null {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized && r.status === "ACTIVE",
  );
  if (!found) return null;
  const token = randomBytes(32).toString("hex");
  found.hospitalConfirmationTokenHash = createHash("sha256")
    .update(token)
    .digest("hex");
  found.hospitalConfirmationExpiresAt = new Date(Date.now() + ttlMs).toISOString();
  found.hospitalConfirmedAt = null;
  found.hospitalConfirmedByName = null;
  found.hospitalConfirmedByRole = null;
  return token;
}

export function memConfirmHospitalRequest(
  code: string,
  token: string,
  name: string,
  role: string,
): boolean {
  const normalized = code.trim().toUpperCase();
  const trimmed = token.trim();
  if (!trimmed || !name.trim() || !role.trim()) return false;
  const tokenHash = createHash("sha256").update(trimmed).digest("hex");
  const found = getStore().requests.find(
    (r) =>
      r.shortCode.toUpperCase() === normalized &&
      r.status === "ACTIVE" &&
      r.hospitalConfirmationTokenHash === tokenHash &&
      r.hospitalConfirmationExpiresAt !== null &&
      Date.parse(r.hospitalConfirmationExpiresAt as string) > Date.now(),
  );
  if (!found) return false;
  found.hospitalConfirmedAt = new Date().toISOString();
  found.hospitalConfirmedByName = name.trim().slice(0, 120);
  found.hospitalConfirmedByRole = role.trim().slice(0, 120);
  found.hospitalVerified = true;
  found.hospitalConfirmationTokenHash = null;
  found.hospitalConfirmationExpiresAt = null;
  return true;
}

export function memRevokeHospitalConfirmation(code: string): void {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  if (!found) return;
  found.hospitalConfirmationTokenHash = null;
  found.hospitalConfirmationExpiresAt = null;
}

export function memIsHospitalConfirmed(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  const found = getStore().requests.find(
    (r) => r.shortCode.toUpperCase() === normalized,
  );
  return Boolean(found?.hospitalConfirmedAt);
}

export function memReserveBankStock(input: {
  code: string;
  bankId: string;
  bloodGroup: BloodGroup;
  unitsUsed: number;
}): boolean {
  const store = getStore();
  const code = input.code.trim().toUpperCase();
  const found = store.requests.find(
    (r) => r.shortCode.toUpperCase() === code,
  );
  if (!found || found.status !== "ACTIVE") return false;
  if (
    !Number.isInteger(input.unitsUsed) ||
    input.unitsUsed < 1 ||
    input.unitsUsed > found.unitsNeeded
  ) {
    return false;
  }
  const bank = store.bloodBanks.find(
    (b) =>
      b.id === input.bankId &&
      b.status === "APPROVED" &&
      b.district === found.district,
  );
  if (!bank) return false;
  const compatible = (COMPATIBLE_GROUPS[found.bloodGroup] ?? []) as string[];
  if (!compatible.includes(input.bloodGroup)) return false;
  const newRow = store.bloodBankStock.find(
    (s) => s.bankId === input.bankId && s.bloodGroup === input.bloodGroup,
  );
  if (!newRow) return false;
  newRow.reservedUnits ??= 0;
  if ((newRow.unitsAvailable ?? 0) < input.unitsUsed) return false;
  newRow.unitsAvailable = (newRow.unitsAvailable ?? 0) - input.unitsUsed;
  newRow.reservedUnits = (newRow.reservedUnits ?? 0) + input.unitsUsed;
  found.reservedBankId = input.bankId;
  found.reservedBankGroup = input.bloodGroup;
  found.reservedBankUnits = input.unitsUsed;
  found.bankReservedAt = new Date().toISOString();
  return true;
}

export function memReleaseBankStockReservation(code: string): void {
  const store = getStore();
  const found = store.requests.find(
    (r) => r.shortCode.toUpperCase() === code.trim().toUpperCase(),
  );
  if (!found) return;
  if (
    found.reservedBankId &&
    found.reservedBankGroup &&
    found.reservedBankUnits
  ) {
    const row = store.bloodBankStock.find(
      (s) =>
        s.bankId === found.reservedBankId &&
        s.bloodGroup === found.reservedBankGroup,
    );
    if (row) {
      row.reservedUnits = Math.max(
        0,
        (row.reservedUnits ?? 0) - (found.reservedBankUnits ?? 0),
      );
      row.unitsAvailable =
        (row.unitsAvailable ?? 0) + (found.reservedBankUnits ?? 0);
    }
  }
  found.reservedBankId = null;
  found.reservedBankGroup = null;
  found.reservedBankUnits = null;
  found.bankReservedAt = null;
}

export function memHasBankReservation(found: BloodRequest): boolean {
  return Boolean(
    found.reservedBankId &&
      found.reservedBankGroup &&
      found.reservedBankUnits,
  );
}

export function memExportRequestData(code: string): BloodRequest | null {
  const store = getStore();
  const found = store.requests.find(
    (r) => r.shortCode.toUpperCase() === code.trim().toUpperCase(),
  );
  return found ? { ...found } : null;
}

export function memDeleteRequestData(code: string): boolean {
  const store = getStore();
  const idx = store.requests.findIndex(
    (r) => r.shortCode.toUpperCase() === code.trim().toUpperCase(),
  );
  if (idx === -1) return false;
  const found = store.requests[idx];
  memReleaseBankStockReservation(found.shortCode);
  const requestId = found.id;
  store.requests.splice(idx, 1);
  store.contactRelays = store.contactRelays.filter(
    (r) => r.requestId !== requestId,
  );
  store.donorAlerts = store.donorAlerts.filter((a) => a.requestId !== requestId);
  store.donorOffers = store.donorOffers.filter((o) => o.requestId !== requestId);
  store.abuseReports = store.abuseReports.filter(
    (r) => r.requestId !== requestId,
  );
  memRecordAdminAudit({
    at: new Date().toISOString(),
    actor: "requester",
    action: "requester_data_deleted",
    target: found.shortCode,
    metadata: { requestId },
  });
  return true;
}
