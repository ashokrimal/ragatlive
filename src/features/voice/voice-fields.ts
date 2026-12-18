import { parseMessage } from "@/features/whatsapp/parser";
import type { BloodComponent, BloodGroup, Urgency } from "@/shared/types";

/** Request form fields that a spoken sentence can fill. */
export interface VoiceRequestFields {
  bloodGroup: BloodGroup | "";
  component: BloodComponent;
  unitsNeeded: number;
  urgency: Urgency;
  district: string;
  city: string;
  hospitalName: string;
  contactPhone: string;
  patientName: string;
}

const UNIT_CUE =
  /\b\d{1,2}\s*(unit|units|pint|pints|bag|bags|pack|packs)\b|[०-९]+\s*(युनिट|पिन्ट|ब्याग|बोतल)/i;
const URGENCY_CUE =
  /(critical|icu|emergency|accident|surgery|operation|gambhir|गम्भीर|अपरेशन|दुर्घटना|urgent|jhatpat|chhito|chito|aaja|today|turant|आज|तुरुन्त|छिटो|normal|planned|routine|scheduled|bholi|tomorrow|भोलि)/i;

/**
 * Fill request form fields from a voice transcript, using the same parser as
 * the WhatsApp bot. Fields that the transcript does not mention keep their
 * current values, so a user can speak the request in more than one turn.
 */
export function fillRequestFieldsFromSpeech(
  previous: VoiceRequestFields,
  transcript: string,
): VoiceRequestFields {
  const parsed = parseMessage(transcript);
  const next = { ...previous };

  if (parsed.bloodGroup) next.bloodGroup = parsed.bloodGroup;
  if (parsed.component !== "WHOLE_BLOOD") next.component = parsed.component;
  if (UNIT_CUE.test(transcript)) next.unitsNeeded = parsed.unitsNeeded;
  if (URGENCY_CUE.test(transcript)) next.urgency = parsed.urgency;
  if (parsed.district) next.district = parsed.district;
  if (parsed.city) next.city = parsed.city;
  if (parsed.hospitalName) {
    next.hospitalName = parsed.hospitalName
      .replace(/^(at|in|to|from|near)\s+/i, "")
      .trim();
  }
  if (parsed.contactPhone) {
    next.contactPhone = parsed.contactPhone
      .replace(/^\+977/, "")
      .replace(/\D/g, "")
      .slice(-10);
  }
  if (parsed.patientName) next.patientName = parsed.patientName;

  return next;
}

export type VoiceFieldKey = keyof VoiceRequestFields;

/** Keys whose values changed after a voice transcript was applied. */
export function changedVoiceFields(
  previous: VoiceRequestFields,
  next: VoiceRequestFields,
): VoiceFieldKey[] {
  return (Object.keys(previous) as VoiceFieldKey[]).filter(
    (key) => previous[key] !== next[key],
  );
}
