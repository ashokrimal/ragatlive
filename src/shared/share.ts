import { bloodComponentWord } from "@/shared/blood-component";
import type { BloodRequest } from "@/shared/types";
import { formatPlace } from "@/shared/place";

export function buildShareMessage(
  request: Pick<
    BloodRequest,
    | "shortCode"
    | "bloodGroup"
    | "component"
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
  const need =
    request.component && request.component !== "WHOLE_BLOOD"
      ? bloodComponentWord(request.component)
      : "blood";
  return [
    `${badge} — ${request.bloodGroup} ${need} needed in ${request.city}`,
    `${request.unitsNeeded} unit${request.unitsNeeded > 1 ? "s" : ""} at ${request.hospitalName}, ${formatPlace(request.city, request.district)}`,
    `Live status & contact: ${origin}/r/${request.shortCode}`,
    `Please forward. Reply DONE on WhatsApp once arranged.`,
  ].join("\n");
}
