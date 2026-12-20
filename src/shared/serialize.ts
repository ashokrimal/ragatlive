import type { BloodRequest, PublicRequest } from "@/shared/types";
import { maskPhone } from "@/shared/utils";

/** Strip private fields and hide the contact number once a request is no longer ACTIVE. */
export function toPublicRequest(
  request: BloodRequest,
  respondedDonors = 0,
): PublicRequest {
  return {
    shortCode: request.shortCode,
    bloodGroup: request.bloodGroup,
    component: request.component ?? "WHOLE_BLOOD",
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
    notes: request.notes,
    hospitalVerified: request.hospitalVerified ?? false,
    phoneVerified: request.phoneVerified ?? false,
    hospitalConfirmedAt: request.hospitalConfirmedAt ?? null,
    hospitalConfirmedByName: request.hospitalConfirmedByName ?? null,
    hospitalConfirmedByRole: request.hospitalConfirmedByRole ?? null,
    createdAt: request.createdAt,
    fulfilledAt: request.fulfilledAt,
    expiresAt: request.expiresAt,
  };
}
