import {
  DEFAULT_COUNTRY_CODE,
  getActiveCountryPack,
} from "@/data/countries";
import type { Donor, PublicDonor } from "@/shared/types";

/**
 * Public donor directory.
 *
 * Only donors who turned `publicListed` on are included. The output never holds
 * a phone number, email, wa id, location or exact hospital. Donors are listed
 * alphabetically, not ranked by donation count, so the directory does not reward
 * donating before the 90-day cooldown ends.
 */

export interface DonorDirectory {
  donors: PublicDonor[];
  totals: {
    listed: number;
    districts: number;
    donations: number;
  };
}

function provinceOf(district: string): string | null {
  return getActiveCountryPack().districts.find((entry) => entry.name === district)?.province ?? null;
}

export function buildDonorDirectory(donors: Donor[]): DonorDirectory {
  // A listing needs a verified phone or email, so an unverified donor who
  // turned the flag on by another route is still left out.
  const listed = donors.filter(
    (donor) =>
      donor.publicListed === true &&
      (donor.phoneVerified === true || donor.emailVerified === true),
  );

  const publicDonors: PublicDonor[] = [...listed]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((donor) => ({
      id: donor.id,
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      city: donor.city,
      district: donor.district,
      countryCode: donor.countryCode ?? DEFAULT_COUNTRY_CODE,
      province: provinceOf(donor.district),
      donationCount: donor.donationCount ?? 0,
      lastDonatedAt: donor.lastDonatedAt,
      isAvailable: donor.isAvailable,
      phoneVerified: Boolean(donor.phoneVerified),
      emailVerified: Boolean(donor.emailVerified),
    }));

  return {
    donors: publicDonors,
    totals: {
      listed: listed.length,
      districts: new Set(listed.map((donor) => donor.district)).size,
      donations: listed.reduce(
        (sum, donor) => sum + (donor.donationCount ?? 0),
        0,
      ),
    },
  };
}
