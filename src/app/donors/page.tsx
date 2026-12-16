import { pageMetadata } from "@/shared/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Droplet, MapPin, Trophy, Users } from "lucide-react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { buildDonorDirectory } from "@/features/donors/directory";
import { listDonors } from "@/server/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Donor directory and leaderboard",
  description:
    "Voluntary blood donors who chose to be listed, with country, province, district and city leaderboards. Phone numbers are never shown.",
  path: "/donors",
});

function DonorRow({
  rank,
  donor,
}: {
  rank: number;
  donor: {
    id: string;
    name: string;
    bloodGroup: string;
    city: string;
    district: string;
    donationCount: number;
    phoneVerified?: boolean;
    emailVerified?: boolean;
  };
}) {
  return (
    <li>
      <Link
        href={`/donors/${donor.id}`}
        className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-paper"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-[12px] font-extrabold text-ink-soft">
          {rank}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1 truncate text-[13px] font-bold text-ink">
            {donor.name}
            {(donor.phoneVerified || donor.emailVerified) && (
              <BadgeCheck
                className="h-3.5 w-3.5 shrink-0 text-blood"
                aria-label="Verified donor"
              />
            )}
          </span>
          <span className="block truncate text-[11px] text-ink-soft">
            {donor.city}, {donor.district}
          </span>
        </span>
        <span className="rounded-md bg-blood-soft px-2 py-1 text-[11px] font-extrabold text-blood">
          {donor.bloodGroup}
        </span>
        <span className="w-14 text-right text-[12px] font-bold text-ink">
          {donor.donationCount}
          <span className="block text-[9px] font-medium uppercase tracking-wide text-ink-soft">
            donations
          </span>
        </span>
      </Link>
    </li>
  );
}

function Board({
  title,
  groups,
}: {
  title: string;
  groups: Array<{
    name: string;
    entries: Array<{
      id: string;
      name: string;
      bloodGroup: string;
      city: string;
      district: string;
      donationCount: number;
    }>;
  }>;
}) {
  if (groups.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
        <Trophy className="h-4 w-4 text-blood" />
        {title}
      </h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        {groups.slice(0, 6).map((group) => (
          <div key={group.name} className="card p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              {group.name}
            </p>
            <ol className="mt-2 space-y-1">
              {group.entries.slice(0, 5).map((entry, index) => (
                <DonorRow key={entry.id} rank={index + 1} donor={entry} />
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function DonorsPage() {
  const directory = buildDonorDirectory(await listDonors());
  const { totals, leaderboards, donors } = directory;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <section className="card overflow-hidden">
          <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-9">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
              <Users className="h-3.5 w-3.5" /> Public donor directory
            </p>
            <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Donors who chose to be seen.
            </h1>
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
              Every person here turned on the public profile while registering.
              Phone numbers are never shown. Open a profile to see their district,
              city and donation count.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/donor" className="btn btn-blood min-h-11 px-4 text-[13px]">
                Join the directory <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/" className="btn btn-outline min-h-11 px-4 text-[13px]">
                See live requests
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-white">
            {[
              { label: "Listed donors", value: totals.listed },
              { label: "Districts", value: totals.districts },
              { label: "Donations", value: totals.donations },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-4 text-center">
                <p className="text-xl font-extrabold text-ink">{stat.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        {donors.length === 0 ? (
          <div className="card mt-6 p-8 text-center">
            <Droplet className="mx-auto h-8 w-8 text-blood" />
            <h2 className="mt-3 text-lg font-bold text-ink">No public donors yet.</h2>
            <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
              Register as a donor and tick “Show me in the donor directory” to
              appear here. You can turn it off at any time.
            </p>
            <Link href="/donor" className="btn btn-blood mt-4 min-h-11 px-4 text-[13px]">
              Register as a donor
            </Link>
          </div>
        ) : (
          <>
            <section className="mt-8">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <Trophy className="h-4 w-4 text-blood" /> Nepal leaderboard
              </h2>
              <ol className="card mt-3 divide-y divide-line p-2">
                {leaderboards.country.map((entry, index) => (
                  <DonorRow key={entry.id} rank={index + 1} donor={entry} />
                ))}
              </ol>
            </section>

            <Board title="Province leaderboards" groups={leaderboards.provinces} />
            <Board title="District leaderboards" groups={leaderboards.districts} />
            <Board title="City leaderboards" groups={leaderboards.cities} />

            <section className="mt-10">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <MapPin className="h-4 w-4 text-blood" /> All listed donors
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {donors.map((donor) => (
                  <li key={donor.id} className="card p-4">
                    <Link href={`/donors/${donor.id}`} className="block">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 truncate text-[14px] font-bold text-ink">
                            {donor.name}
                            {(donor.phoneVerified || donor.emailVerified) && (
                              <BadgeCheck
                                className="h-4 w-4 shrink-0 text-blood"
                                aria-label="Verified donor"
                              />
                            )}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-ink-soft">
                            {donor.city}, {donor.district}
                          </p>
                        </div>
                        <span className="rounded-md bg-blood-soft px-2 py-1 text-[11px] font-extrabold text-blood">
                          {donor.bloodGroup}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px] text-ink-soft">
                        <span className="inline-flex items-center gap-1">
                          <Droplet className="h-3 w-3 text-blood" />
                          {donor.donationCount} recorded
                        </span>
                        <span
                          className={
                            donor.isAvailable
                              ? "font-bold text-safe"
                              : "font-bold text-ink-soft"
                          }
                        >
                          {donor.isAvailable ? "Available" : "On pause"}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
