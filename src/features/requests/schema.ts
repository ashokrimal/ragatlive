import { z } from "zod";

import { BLOOD_COMPONENTS, BLOOD_GROUPS, URGENCIES } from "@/shared/types";
import { getActiveCountryPack } from "@/data/countries";
import { normalizePhone } from "@/shared/utils";

const COUNTRY = getActiveCountryPack();
const districtNames = COUNTRY.districts.map((d) => d.name) as [string, ...string[]];

export const requestInputSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS as unknown as [string, ...string[]]),
  component: z
    .enum(BLOOD_COMPONENTS as unknown as [string, ...string[]])
    .default("WHOLE_BLOOD"),
  unitsNeeded: z.coerce.number().int().min(1).max(10).default(1),
  urgency: z.enum(URGENCIES as unknown as [string, ...string[]]).default("NORMAL"),
  patientName: z.string().trim().max(100).optional().nullable().transform((v) => v || null),
  hospitalName: z.string().trim().min(2).max(120),
  city: z.string().trim().max(100).optional(),
  district: z.enum(districtNames),
  contactPhone: z.string().refine((v) => Boolean(normalizePhone(v)), {
    message: `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`,
  }),
  notes: z.string().trim().max(500).optional().nullable().transform((v) => v || null),
  source: z.enum(["WEB", "WHATSAPP"]).optional(),
  idempotencyKey: z.string().trim().max(64).optional().nullable().transform((v) => v || null),
});

export type RequestInput = z.infer<typeof requestInputSchema>;

export function flattenRequestErrors(error: z.ZodError): Record<string, string> {
  const flat = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  const out: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flat)) {
    if (messages && messages.length > 0) out[key] = messages[0];
  }
  return out;
}