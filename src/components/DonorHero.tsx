"use client";

import { BellRing, HeartPulse, MapPin, Users } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

export function DonorHero({
  donorsCount,
  availableCount,
  districtsCount,
}: {
  donorsCount: number;
  availableCount: number;
  districtsCount: number;
}) {
  const { t } = useLang();
  const stats = [
    { icon: Users, value: donorsCount, label: t.donorPage.statDonors },
    { icon: BellRing, value: availableCount, label: t.donorPage.statAvailable },
    { icon: MapPin, value: districtsCount, label: t.donorPage.statDistricts },
  ];
  return (
    <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-safe-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-safe">
          <HeartPulse className="h-3 w-3" /> {t.donorPage.pill}
        </p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {t.donorPage.title}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft">
          {t.donorPage.lead}
        </p>
        <p className="nepali mt-2 text-[13px] text-ink-soft">
          रक्तदाता बन्नुहोस् — तपाईंको नम्बर सार्वजनिक हुँदैन।
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="card px-3 py-4 text-center">
            <stat.icon className="mx-auto h-4 w-4 text-ink-soft" />
            <p className="tabular mt-2 text-2xl font-extrabold leading-none text-ink">
              {stat.value}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">
              {stat.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}