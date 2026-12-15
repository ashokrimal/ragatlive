import { z } from "zod";

import type { BloodGroup, Urgency } from "@/shared/types";
import { BLOOD_GROUPS, URGENCIES } from "@/shared/types";

export interface ParsedMessage {
  intent: "CREATE_REQUEST" | "MARK_FULFILLED" | "REGISTER_DONOR" | "STATUS_CHECK" | "UNKNOWN";
  bloodGroup: BloodGroup | null;
  /** A bare group with no sign, e.g. "O ragat chahiyo". Ask A+ or A-. */
  bloodGroupSignUnknown: "A" | "B" | "AB" | "O" | null;
  unitsNeeded: number;
  urgency: Urgency;
  hospitalName: string | null;
  city: string | null;
  district: string | null;
  contactPhone: string | null;
  patientName: string | null;
  missingFields: string[];
  raw: string;
}

export const parsedMessageSchema: z.ZodType<ParsedMessage> = z.object({
  intent: z.enum(["CREATE_REQUEST", "MARK_FULFILLED", "REGISTER_DONOR", "STATUS_CHECK", "UNKNOWN"]),
  bloodGroup: z.enum(BLOOD_GROUPS as unknown as [string, ...string[]]).nullable(),
  bloodGroupSignUnknown: z.enum(["A", "B", "AB", "O"]).nullable(),
  unitsNeeded: z.number().int().min(1).max(10),
  urgency: z.enum(URGENCIES as unknown as [string, ...string[]]),
  hospitalName: z.string().nullable(),
  city: z.string().nullable(),
  district: z.string().nullable(),
  contactPhone: z.string().nullable(),
  patientName: z.string().nullable(),
  missingFields: z.array(z.string()),
  raw: z.string(),
}) as z.ZodType<ParsedMessage>;