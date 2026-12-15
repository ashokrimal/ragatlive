import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { dictionaries } from "@/shared/i18n";
import { DIRECT_SPONSORS } from "@/shared/direct-sponsors";
import { PrintPosterButton } from "@/components/PrintPosterButton";

export const metadata: Metadata = {
  title: "Sponsor poster",
  description:
    "Print a poster with the eSewa, Khalti, connectIPS and Global IME codes, so a shop, a camp or a college can scan and support RagatLive.",
};

export default function SponsorPosterPage() {
  const en = dictionaries.en.sponsorPoster;
  const ne = dictionaries.ne.sponsorPoster;
  const shown = DIRECT_SPONSORS.filter((item) => !item.hidden);

  return (
    <div className="min-h-screen bg-paper px-3 py-5 print:bg-white print:p-0">
      <style>{"@page { size: A4 portrait; margin: 12mm; }"}</style>

      <div className="mx-auto max-w-3xl print:max-w-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/support"
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" /> {en.back}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
              <Printer className="h-4 w-4" /> {en.printHint}
            </span>
            <PrintPosterButton label={en.print} />
          </div>
        </div>

        <article className="relative overflow-hidden rounded-2xl border-4 border-blood bg-white p-7 text-ink shadow-xl print:rounded-none print:border-[3mm] print:p-[10mm] print:shadow-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-blood">
                RagatLive
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-ink-soft">
                {en.website}
              </p>
            </div>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blood text-2xl font-black text-white">
              +
            </span>
          </div>

          <div className="mt-8">
            <h1 className="text-4xl font-black leading-[1.05] tracking-tight text-ink sm:text-5xl">
              {en.title}
            </h1>
            <p className="mt-2 text-2xl font-bold leading-snug text-blood">
              {ne.title}
            </p>
            <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-ink-soft">
              {en.lead}
            </p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-ink-soft">
              {ne.lead}
            </p>
            <p className="mt-3 text-sm font-bold text-ink">{en.scan}</p>
            <p className="text-sm font-semibold text-ink-soft">{ne.scan}</p>
          </div>

          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {shown.map((item) => (
              <li
                key={item.id}
                className="break-inside-avoid rounded-xl border border-line bg-paper/70 p-4"
              >
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small brand mark */}
                  <img
                    src={item.iconSrc}
                    alt=""
                    width={96}
                    height={96}
                    aria-hidden="true"
                    className="h-8 w-8 object-contain"
                  />
                  <p className="text-[15px] font-bold text-ink">{item.name}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- the code must stay exact */}
                <img
                  src={item.qrSrc}
                  srcSet={item.qrSrcSet}
                  sizes="(min-width: 640px) 300px, 300px"
                  width={item.width}
                  height={item.height}
                  alt={`${item.name} QR code`}
                  className="mx-auto mt-3 block h-auto w-full max-w-[220px]"
                />
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
                  {item.accountNumber
                    ? en.account
                    : item.mobileNumber
                      ? en.mobile
                      : en.wallet}
                </p>
                <p className="tabular text-base font-extrabold tracking-tight text-ink">
                  {item.payTo}
                </p>
                {item.holder && (
                  <p className="mt-1 text-[11px] leading-snug text-ink-soft">
                    {en.holder.replace("{name}", item.holder)}
                  </p>
                )}
                <p className="text-[11px] leading-snug text-ink-soft">
                  {ne.holder.replace("{name}", item.holder ?? "")}
                </p>
                {item.holder && (
                  <>
                    <p className="mt-1 text-[11px] font-bold leading-snug text-blood">
                      {en.accountCheck.replace("{name}", item.holder)}
                    </p>
                    <p className="text-[11px] font-bold leading-snug text-blood">
                      {ne.accountCheck.replace("{name}", item.holder)}
                    </p>
                  </>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-6 border-t border-line pt-4">
            <p className="text-[12px] font-medium leading-relaxed text-ink-soft">
              {en.note}
            </p>
            <p className="mt-1 text-[12px] font-medium leading-relaxed text-ink-soft">
              {ne.note}
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
