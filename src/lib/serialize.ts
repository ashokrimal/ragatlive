import type { BloodRequest, PublicRequest } from "./types";

/** Strip private fields and hide the contact number once a request is no longer ACTIVE. */
export function toPublicRequest(request: BloodRequest): PublicRequest {
  return {
    shortCode: request.shortCode,
    bloodGroup: request.bloodGroup,
    unitsNeeded: request.unitsNeeded,
    urgency: request.urgency,
    patientName: request.patientName,
    hospitalName: request.hospitalName,
    city: request.city,
    district: request.district,
    contactPhone: request.status === "ACTIVE" && request.isVerified ? request.contactPhone : null,
    status: request.status,
    source: request.source,
    notes: request.notes,
    createdAt: request.createdAt,
    fulfilledAt: request.fulfilledAt,
    expiresAt: request.expiresAt,
  };
}
