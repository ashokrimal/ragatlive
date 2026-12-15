import type { BloodRequest, PublicRequest } from "@/shared/types";
import { maskPhone } from "@/shared/utils";

/**
 * Strip private fields. Hide the contact number and the family note once a
 * request is no longer ACTIVE: closed history stays public for statistics,
 * but free-text notes often repeat a phone number.
 */
export function toPublicRequest(
  request: BloodRequest,
  respondedDonors = 0,
): PublicRequest {
  return {
    shortCode: request.shortCode,
    bloodGroup: request.bloodGroup,
    unitsNeeded: request.unitsNeeded,
    unitsArranged: request.unitsArranged ?? 0,
    urgency: request.urgency,
    patientName: request.patientName,
    hospitalName: request.hospitalName,
    city: request.city,
    district: request.district,
    contactPhone:
      request.status === "ACTIVE" ? maskPhone(request.contactPhone) : null,
    respondedDonors,
    status: request.status,
    source: request.source,
    notes: request.status === "ACTIVE" ? request.notes : null,
    hospitalVerified: request.hospitalVerified ?? false,
    phoneVerified: request.phoneVerified ?? false,
    createdAt: request.createdAt,
    fulfilledAt: request.fulfilledAt,
    expiresAt: request.expiresAt,
  };
}
