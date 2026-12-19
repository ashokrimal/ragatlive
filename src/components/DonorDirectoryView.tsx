"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Droplet, MapPin, Users } from "lucide-react";

import { useLang } from "./LanguageProvider";

interface DirectoryDonor {
  id: string;
  name: string;
  city: string;
  district: string;
  bloodGroup: string;
  isAvailable: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

interface DirectoryTotals {
  listed: number;
  districts: number;
}

export function DonorDirectoryView({
  donors,
  totals,
}: {
  donors: DirectoryDonor[];
  totals: DirectoryTotals;
}) {
  const { t } = useLang();

  return (
    <>
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-9">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
            <Users className="h-3.5 w-3.5" /> {t.donorDirectory.pill}
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {t.donorDirectory.title}
          </h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
            {t.donorDirectory.lead}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/donor" className="btn btn-blood min-h-11 px-4 text-[13px]">
              {t.donorDirectory.join} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/" className="btn btn-outline min-h-11 px-4 text-[13px]">
              {t.donorDirectory.seeRequests}
            </Link>
          </div>
        </div>

        {donors.length > 0 && (
          <div className="grid grid-cols-2 divide-x divide-line border-t border-line bg-white">
            {[
              { label: t.donorDirectory.statListed, value: totals.listed },
              { label: t.donorDirectory.statDistricts, value: totals.districts },
            ].map((stat) => (
              <div key={stat.label} className="px-4 py-4 text-center">
                <p className="text-xl font-extrabold text-ink">{stat.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-soft">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {donors.length === 0 ? (
        <div className="card mt-6 p-8 text-center">
          <Droplet className="mx-auto h-8 w-8 text-blood" />
          <h2 className="mt-3 text-lg font-bold text-ink">
            {t.donorDirectory.emptyTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-ink-soft">
            {t.donorDirectory.emptyBody}
          </p>
          <Link href="/donor" className="btn btn-blood mt-4 min-h-11 px-4 text-[13px]">
            {t.donorDirectory.register}
          </Link>
        </div>
      ) : (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            <MapPin className="h-4 w-4 text-blood" /> {t.donorDirectory.allListed}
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
                            aria-label={t.donorForm.verifiedDonor}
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
                    {(donor.phoneVerified || donor.emailVerified) && (
                      <span className="inline-flex items-center gap-1">
                        <BadgeCheck className="h-3 w-3 text-blood" />
                        {t.donorForm.verifiedDonor}
                      </span>
                    )}
                    <span
                      className={
                        donor.isAvailable
                          ? "font-bold text-safe"
                          : "font-bold text-ink-soft"
                      }
                    >
                      {donor.isAvailable
                        ? t.donorDirectory.available
                        : t.donorDirectory.onPause}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
