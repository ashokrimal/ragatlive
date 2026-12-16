import type { BloodRequest } from "@/shared/types";
import { formatPlace } from "@/shared/place";

export function buildShareMessage(
  request: Pick<
    BloodRequest,
    | "shortCode"
    | "bloodGroup"
    | "unitsNeeded"
    | "urgency"
    | "hospitalName"
    | "city"
    | "district"
  >,
  origin = "",
): string {
  const badge =
    request.urgency === "CRITICAL"
      ? "🚨 CRITICAL"
      : request.urgency === "URGENT"
        ? "⚠️ URGENT"
        : "🩸 NEEDED";
  return [
    `${badge} — ${request.bloodGroup} blood needed in ${request.city}`,
    `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""} at ${request.hospitalName}, ${formatPlace(request.city, request.district)}`,
    `Live status & contact: ${origin}/r/${request.shortCode}`,
    `Please forward. Reply DONE on WhatsApp once arranged.`,
  ].join("\n");
}
