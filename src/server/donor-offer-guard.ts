import {
  canDonateTo,
  daysUntilEligible,
  isEligibleToDonate,
} from "@/shared/blood-logic";
import type { BloodGroup } from "@/shared/types";

export interface OfferGuardDonor {
  bloodGroup: BloodGroup;
  lastDonatedAt: string | null;
}

export type OfferGuardInput = {
  /** The offerer proved the phone number with an OTP or a device claim. */
  verified: boolean;
  /** The registered donor row for that phone, or null when there is none. */
  donor: OfferGuardDonor | null;
  requestBloodGroup: BloodGroup;
  now?: number;
};

export type OfferGuardResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

/**
 * Decide if a web donor may offer on a request.
 *
 * A name alone is not enough: the phone must be verified, the number must
 * belong to a registered donor, the donor's blood group must be compatible
 * with the request, and the donor must be past the 90-day cooldown.
 */
export function guardDonorOffer(input: OfferGuardInput): OfferGuardResult {
  if (!input.verified) {
    return {
      ok: false,
      status: 403,
      error: "Verify this phone number at /donor before you offer to donate.",
    };
  }
  const donor = input.donor;
  if (!donor) {
    return {
      ok: false,
      status: 403,
      error:
        "Register this phone number as a donor at /donor before you offer to donate.",
    };
  }
  if (!canDonateTo(donor.bloodGroup, input.requestBloodGroup)) {
    return {
      ok: false,
      status: 409,
      error: `Blood group ${donor.bloodGroup} cannot donate to a ${input.requestBloodGroup} request.`,
    };
  }
  if (!isEligibleToDonate(donor.lastDonatedAt, input.now)) {
    const days = daysUntilEligible(donor.lastDonatedAt, input.now);
    return {
      ok: false,
      status: 409,
      error: `You can donate again in ${days} day${days === 1 ? "" : "s"}.`,
    };
  }
  return { ok: true };
}
