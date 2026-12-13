import {
  DEFAULT_COUNTRY_CODE,
  getActiveCountryPack,
} from "@/data/countries";
import type { Donor, PublicDonor } from "@/shared/types";

/**
 * Public donor directory and leaderboards.
 *
 * Only donors who turned `publicListed` on are included. The output never holds
 * a phone number, email, wa id, location or exact hospital: a profile shows a
 * name, blood group, district, city and a self-reported donation count.
 *
 * Ranking is by donations, then most recent donation, then name so a tie is
 * stable and not decided by insertion order.
 */

export const LEADERBOARD_SIZE = 10;

export interface LeaderboardEntry {
  id: string;
  name: string;
  bloodGroup: string;
  district: string;
  city: string;
  province: string | null;
  donationCount: number;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

export interface DonorDirectory {
  donors: PublicDonor[];
  totals: {
    listed: number;
    districts: number;
    donations: number;
  };
  leaderboards: {
    country: LeaderboardEntry[];
    provinces: Array<{ name: string; entries: LeaderboardEntry[] }>;
    districts: Array<{ name: string; entries: LeaderboardEntry[] }>;
    cities: Array<{ name: string; entries: LeaderboardEntry[] }>;
  };
}

function provinceOf(district: string): string | null {
  return getActiveCountryPack().districts.find((entry) => entry.name === district)?.province ?? null;
}

function entryOf(donor: Donor): LeaderboardEntry {
  return {
    id: donor.id,
    name: donor.name,
    bloodGroup: donor.bloodGroup,
    district: donor.district,
    city: donor.city,
    province: provinceOf(donor.district),
    donationCount: donor.donationCount ?? 0,
    phoneVerified: Boolean(donor.phoneVerified),
    emailVerified: Boolean(donor.emailVerified),
  };
}

function rank(donors: Donor[]): LeaderboardEntry[] {
  return [...donors]
    .sort((a, b) => {
      const byCount = (b.donationCount ?? 0) - (a.donationCount ?? 0);
      if (byCount !== 0) return byCount;
      const aLast = a.lastDonatedAt ? Date.parse(a.lastDonatedAt) : 0;
      const bLast = b.lastDonatedAt ? Date.parse(b.lastDonatedAt) : 0;
      if (bLast !== aLast) return bLast - aLast;
      return a.name.localeCompare(b.name);
    })
    .slice(0, LEADERBOARD_SIZE)
    .map(entryOf);
}

function grouped(
  donors: Donor[],
  key: (donor: Donor) => string | null,
): Array<{ name: string; entries: LeaderboardEntry[] }> {
  const buckets = new Map<string, Donor[]>();
  for (const donor of donors) {
    const name = key(donor);
    if (!name) continue;
    const list = buckets.get(name) ?? [];
    list.push(donor);
    buckets.set(name, list);
  }
  return [...buckets.entries()]
    .map(([name, list]) => ({ name, entries: rank(list) }))
    .sort((a, b) => {
      const countDiff = b.entries.length - a.entries.length;
      return countDiff !== 0 ? countDiff : a.name.localeCompare(b.name);
    });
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
    .sort((a, b) => (b.donationCount ?? 0) - (a.donationCount ?? 0))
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
    leaderboards: {
      country: rank(listed),
      provinces: grouped(listed, (donor) => provinceOf(donor.district)),
      districts: grouped(listed, (donor) => donor.district),
      cities: grouped(listed, (donor) => donor.city),
    },
  };
}
