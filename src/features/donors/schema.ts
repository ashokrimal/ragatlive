import { z } from "zod";

import { BLOOD_GROUPS } from "@/shared/types";
import { getActiveCountryPack } from "@/data/countries";
import { normalizeEmail, normalizePhone } from "@/shared/utils";

const COUNTRY = getActiveCountryPack();
const districtNames = COUNTRY.districts.map((d) => d.name) as [string, ...string[]];

const donorBaseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  bloodGroup: z.enum(BLOOD_GROUPS as unknown as [string, ...string[]]),
  contactPhone: z.string().optional(),
  phone: z.string().optional(),
  district: z.enum(districtNames),
  city: z.string().trim().max(100).optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || Boolean(normalizeEmail(v)), {
      message: "Enter a valid email address.",
    }),
  alertChannel: z.enum(["EMAIL", "BOTH", "WHATSAPP"]).optional(),
  isAvailable: z.boolean().optional(),
  alertDistricts: z.array(z.string()).optional(),
  alertBloodGroups: z.array(z.string()).optional(),
  publicListed: z.boolean().optional(),
  predictiveOptIn: z.boolean().optional(),
});

export const donorRegistrationSchema = donorBaseSchema.refine(
  (data) => Boolean(normalizePhone(String(data.contactPhone ?? data.phone ?? ""))),
  { message: `Enter a valid ${COUNTRY.demonym} mobile number (${COUNTRY.phone.placeholderHint}).`, path: ["contactPhone"] },
);

export type DonorInput = z.infer<typeof donorRegistrationSchema>;

export const donorInputSchema = donorRegistrationSchema;
export const donorSchema = donorRegistrationSchema;
export const donorUpdateSchema = donorBaseSchema.partial();

export function flattenDonorErrors(error: z.ZodError): Record<string, string> {
  const flat = error.flatten().fieldErrors as Record<string, string[] | undefined>;
  const out: Record<string, string> = {};
  for (const [key, messages] of Object.entries(flat)) {
    if (messages && messages.length > 0) out[key] = messages[0];
  }
  return out;
}