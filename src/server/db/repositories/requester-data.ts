import type { BloodRequest as PrismaBloodRequest } from "@/generated/prisma/client";
import type {
  BloodComponent,
  BloodGroup,
  RequestSource,
  RequestStatus,
  Urgency,
} from "@/shared/types";
import { ready, mapRequest, type RequestRow } from "../client";
import { getPrisma } from "../prisma";
import {
  memDeleteRequestData,
  memExportRequestData,
} from "../memory";
import { releaseBankStockReservation } from "./blood-bank-stock";
import { recordAdminAudit } from "./admin-audit";

function toRequestRow(row: PrismaBloodRequest): RequestRow {
  return {
    id: row.id,
    short_code: row.shortCode,
    blood_group: row.bloodGroup as BloodGroup,
    component: row.component as BloodComponent,
    units_needed: row.unitsNeeded,
    units_arranged: row.unitsArranged,
    outcome: row.outcome,
    outcome_at: row.outcomeAt,
    urgency: row.urgency as Urgency,
    patient_name: row.patientName,
    hospital_name: row.hospitalName,
    city: row.city,
    district: row.district,
    contact_phone: row.contactPhone,
    country_code: row.countryCode,
    requester_wa_id: row.requesterWaId,
    status: row.status as RequestStatus,
    source: row.source as RequestSource,
    notes: row.notes,
    created_at: row.createdAt,
    fulfilled_at: row.fulfilledAt,
    expires_at: row.expiresAt,
    hospital_verified: row.hospitalVerified,
    phone_verified: row.phoneVerified,
    close_token_hash: row.closeTokenHash,
    renewal_reminder_sent_at: row.renewalReminderSentAt,
    escalated_at: row.escalatedAt,
    bank_fallback_recorded_at: row.bankFallbackRecordedAt,
    fulfilled_bank_id: row.fulfilledBankId,
    fulfilled_bank_group: row.fulfilledBankGroup as BloodGroup | null,
    fulfilled_bank_units: row.fulfilledBankUnits,
    bank_credited_at: row.bankCreditedAt,
    renew_token_hash: row.renewTokenHash,
    renewal_claim_expires_at: row.renewalClaimExpiresAt,
    renewed_at: row.renewedAt,
    reserved_bank_id: row.reservedBankId,
    reserved_bank_group: row.reservedBankGroup as BloodGroup | null,
    reserved_bank_units: row.reservedBankUnits,
    bank_reserved_at: row.bankReservedAt,
    hospital_confirmation_token_hash: row.hospitalConfirmationTokenHash,
    hospital_confirmation_expires_at: row.hospitalConfirmationExpiresAt,
    hospital_confirmed_at: row.hospitalConfirmedAt,
    hospital_confirmed_by_name: row.hospitalConfirmedByName,
    hospital_confirmed_by_role: row.hospitalConfirmedByRole,
    idempotency_key: row.idempotencyKey,
    anomaly_flag: row.anomalyFlag,
  };
}

function withoutTokenHashes(
  request: Record<string, unknown>,
): Record<string, unknown> {
  const exported = { ...request };
  delete exported.closeTokenHash;
  delete exported.renewTokenHash;
  delete exported.hospitalConfirmationTokenHash;
  return exported;
}

export async function exportRequestData(code: string): Promise<Record<string, unknown> | null> {
  if (!(await ready())) {
    const r = memExportRequestData(code);
    return r
      ? withoutTokenHashes(r as unknown as Record<string, unknown>)
      : null;
  }
  const row = await getPrisma().bloodRequest.findFirst({
    where: {
      shortCode: { equals: code.trim().toUpperCase(), mode: "insensitive" },
    },
  });
  return row
    ? withoutTokenHashes(
        mapRequest(toRequestRow(row)) as unknown as Record<string, unknown>,
      )
    : null;
}

export async function deleteRequestData(code: string): Promise<boolean> {
  if (!(await ready())) {
    return memDeleteRequestData(code);
  }
  const normalized = code.trim().toUpperCase();
  const prisma = getPrisma();
  const found = await prisma.bloodRequest.findFirst({
    where: { shortCode: { equals: normalized, mode: "insensitive" } },
    select: { id: true, shortCode: true },
  });
  if (!found) return false;
  await releaseBankStockReservation(found.shortCode).catch(() => undefined);
  const requestId = found.id;
  await prisma.$transaction(async (tx) => {
    await tx.contactRelay.deleteMany({ where: { requestId } });
    await tx.donorAlert.deleteMany({ where: { requestId } });
    await tx.donorOffer.deleteMany({ where: { requestId } });
    await tx.abuseReport.deleteMany({ where: { requestId } });
    await tx.bloodRequest.deleteMany({ where: { id: requestId } });
  });
  await recordAdminAudit({
    at: new Date().toISOString(),
    actor: "requester",
    action: "requester_data_deleted",
    target: found.shortCode,
    metadata: { requestId },
  }).catch(() => undefined);
  return true;
}
