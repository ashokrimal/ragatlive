import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft, Printer } from "lucide-react";
import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import { dictionaries } from "@/shared/i18n";
import {
  POSTER_SIZES,
  posterDistrict,
  posterQrSvg,
  posterTarget,
  type PosterKind,
  type PosterSize,
} from "@/features/posters";
import { PrintPosterButton } from "@/components/PrintPosterButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Printable QR posters",
  description:
    "Print a bilingual QR poster for a hospital or donation camp. The code opens the request form or donor form with the district selected.",
};

type PageProps = {
  searchParams: Promise<{ district?: string; kind?: string; size?: string }>;
};

function resolveKind(value: string | undefined): PosterKind {
  return value === "donor" ? "donor" : "request";
}

function resolveSize(value: string | undefined): PosterSize {
  return POSTER_SIZES.includes(value as PosterSize)
    ? (value as PosterSize)
    : "A4";
}

export default async function PosterPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const kind = resolveKind(params.kind);
  const size = resolveSize(params.size);
  const district = posterDistrict(params.district);

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "ragatlive.vercel.app";
  const proto =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  const target = posterTarget(kind, district);
  const targetUrl = `${proto}://${host}${target}`;
  const qrSvg = posterQrSvg(targetUrl);

  const en = dictionaries.en.poster;
  const ne = dictionaries.ne.poster;
  const title = kind === "donor" ? en.titleDonor : en.titleRequest;
  const titleNe = kind === "donor" ? ne.titleDonor : ne.titleRequest;
  const lead = kind === "donor" ? en.leadDonor : en.leadRequest;
  const leadNe = kind === "donor" ? ne.leadDonor : ne.leadRequest;

  return (
    <div className="min-h-screen bg-paper px-3 py-5 print:bg-white print:p-0">
      <style>{`@page { size: ${size} portrait; margin: 12mm; }`}</style>

      <div className="mx-auto max-w-3xl print:max-w-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" /> Back to RagatLive
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
              <Printer className="h-4 w-4" /> {en.printHint}
            </span>
            <PrintPosterButton label={en.print} />
          </div>
        </div>

        <form
          method="get"
          className="mb-4 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-3 print:hidden"
        >
          <label className="text-[12px] font-semibold text-ink-soft">
            {en.kindLabel}
            <select name="kind" defaultValue={kind} className="field mt-1">
              <option value="request">{en.kindRequest}</option>
              <option value="donor">{en.kindDonor}</option>
            </select>
          </label>
          <label className="text-[12px] font-semibold text-ink-soft">
            {en.districtLabel}
            <select
              name="district"
              defaultValue={district ?? ""}
              className="field mt-1"
            >
              <option value="">{en.allDistricts}</option>
              {DISTRICTS.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-semibold text-ink-soft">
            {en.sizeLabel}
            <select name="size" defaultValue={size} className="field mt-1">
              {POSTER_SIZES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="btn btn-outline min-h-11 px-4 text-[13px] sm:col-span-3"
          >
            {en.update}
          </button>
        </form>

        <article className="relative overflow-hidden rounded-2xl border-4 border-blood bg-white p-7 text-ink shadow-xl print:rounded-none print:border-[3mm] print:p-[10mm] print:shadow-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-blood">
                RagatLive
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-ink-soft">
                ragatlive.vercel.app
              </p>
            </div>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blood text-2xl font-black text-white">
              +
            </span>
          </div>

          <div className="mt-8">
            <h1 className="text-4xl font-black leading-[1.05] tracking-tight text-ink sm:text-5xl">
              {title}
            </h1>
            <p className="mt-2 text-2xl font-bold leading-snug text-blood">
              {titleNe}
            </p>
            <p className="mt-4 max-w-xl text-base font-medium leading-relaxed text-ink-soft">
              {lead}
            </p>
            <p className="mt-1 text-sm font-medium leading-relaxed text-ink-soft">
              {leadNe}
            </p>
          </div>

          <div className="mt-7 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <div
              className="w-52 shrink-0 rounded-xl border border-line bg-white p-2 sm:w-60 [&>svg]:h-auto [&>svg]:w-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
            <div className="text-center sm:text-left">
              <p className="inline-flex rounded-full bg-ink px-4 py-2 text-sm font-extrabold uppercase tracking-wide text-white">
                {en.scan}
              </p>
              <p className="mt-1 text-[13px] font-semibold text-ink">
                {ne.scan}
              </p>
              <p className="mt-4 text-lg font-black text-ink">
                {district ?? en.allDistricts}
              </p>
              <p className="text-[13px] font-medium text-ink-soft">
                {district ? ne.districtLabel : ne.allDistricts}
              </p>
            </div>
          </div>

          <div className="mt-7 grid gap-2 border-t-2 border-line pt-4 text-[13px] font-semibold text-ink sm:grid-cols-2">
            <p>{en.noAccount}</p>
            <p className="sm:text-right">{ne.noAccount}</p>
          </div>
        </article>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-soft print:hidden">
          {en.footnote}
        </p>
      </div>
    </div>
  );
}
