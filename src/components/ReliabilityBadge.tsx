"use client";

import Link from "next/link";
import { useLang } from "./LanguageProvider";
import { donorReliabilityTier } from "@/shared/donor-reputation";
import type { Donor } from "@/shared/types";

export function ReliabilityBadge({ donor }: { donor: Donor }) {
  const { t } = useLang();
  const tier = donorReliabilityTier(donor);
  const label =
    tier === "reliable"
      ? t.donorForm.reliabilityBadgeReliable
      : tier === "watch"
        ? t.donorForm.reliabilityBadgeWatch
        : t.donorForm.reliabilityBadgeNew;
  const tip =
    tier === "watch" ? t.donorForm.reliabilityRecoveryTip : null;

  return (
    <div className="mt-2">
      <span className="inline-flex items-center rounded-full bg-canvas px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {label}
      </span>
      {tip && (
        <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">{tip}</p>
      )}
      {(((donor.donationCount ?? 0) + (donor.fulfillmentCount ?? 0) > 0) || ((donor.helpfulCount ?? 0) > 0)) && (
        <p className="mt-2">
          <Link
            href={`/donors/${donor.id}/certificate`}
            className="text-[12px] font-bold text-blood underline underline-offset-4"
          >
            {t.donorForm.donationProofLink}
          </Link>
        </p>
      )}
      {(donor.helpfulCount ?? 0) > 0 && (
        <p className="mt-2 text-[12px] text-ink-soft">
          {t.donorForm.helpfulDonations}: {donor.helpfulCount}
        </p>
      )}
    </div>
  );
}