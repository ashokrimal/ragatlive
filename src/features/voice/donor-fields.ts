import { parseMessage } from "@/features/whatsapp/parser";
import type { BloodGroup } from "@/shared/types";

/** Donor form fields that a spoken sentence can fill. */
export interface VoiceDonorFields {
  name: string;
  phone: string;
  bloodGroup: BloodGroup | "";
  district: string;
  city: string;
}

function extractName(transcript: string): string | null {
  const match = transcript.match(
    /(?:my name is|name is|name|मेरो नाम|नाम)\s*[:,\-]?\s*([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F.\s]{1,40})/i,
  );
  if (!match) return null;
  const name = match[1]
    .split(/[,.\d]|blood|ragat|group|रक्त|समूह/i)[0]
    .trim();
  return name || null;
}

/**
 * Fill donor form fields from a voice transcript using the shared parser.
 * Fields not mentioned keep their current values.
 */
export function fillDonorFieldsFromSpeech(
  previous: VoiceDonorFields,
  transcript: string,
): VoiceDonorFields {
  const parsed = parseMessage(transcript);
  const next = { ...previous };

  const name = extractName(transcript) ?? parsed.patientName;
  if (name) next.name = name;
  if (parsed.bloodGroup) next.bloodGroup = parsed.bloodGroup;
  if (parsed.district) next.district = parsed.district;
  if (parsed.city) next.city = parsed.city;
  if (parsed.contactPhone) {
    next.phone = parsed.contactPhone
      .replace(/^\+977/, "")
      .replace(/\D/g, "")
      .slice(-10);
  }

  return next;
}
