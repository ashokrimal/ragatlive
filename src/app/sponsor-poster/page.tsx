import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { dictionaries } from "@/shared/i18n";
import { DIRECT_SPONSORS } from "@/shared/direct-sponsors";
import {
  resolveSponsorPosterLang,
  resolveSponsorPosterSize,
  sponsorPosterPageRule,
  SPONSOR_POSTER_LANGS,
  SPONSOR_POSTER_SIZES,
  type SponsorPosterLang,
  type SponsorPosterSize,
} from "@/shared/sponsor-poster";
import { PrintPosterButton } from "@/components/PrintPosterButton";

export const metadata: Metadata = {
  title: "Sponsor poster",
  description:
    "Print a poster with the eSewa, Khalti, connectIPS and Global IME codes, so a shop, a camp or a college can scan and support RagatLive.",
};

type PageProps = {
  searchParams: Promise<{ size?: string; lang?: string }>;
};

const SIZE_LABEL_KEYS: Record<SponsorPosterSize, "sizeA4" | "sizeA5"> = {
  A4: "sizeA4",
  A5: "sizeA5",
};

const LANG_LABEL_KEYS: Record<
  SponsorPosterLang,
  "langBoth" | "langEnglish" | "langNepali"
> = {
  both: "langBoth",
  en: "langEnglish",
  ne: "langNepali",
};

// Print sizes use millimetres so the layout matches the paper in the browser
// print dialog. A5 uses smaller type and cards that fit its 148 x 210 mm sheet;
// the Nepali-only sheet has larger type because it has one language to show.
const POSTER_CSS = `
.sponsor-poster .poster-sheet { padding: 6mm; }
.sponsor-poster[data-size="a5"] .poster-sheet { padding: 4mm; }
.sponsor-poster .poster-brand { font-size: 2.9mm; line-height: 1.2; }
.sponsor-poster .poster-website { font-size: 2.8mm; line-height: 1.2; margin-top: 0.4mm; }
.sponsor-poster[data-size="a5"] .poster-website { font-size: 2.2mm; }
.sponsor-poster .poster-mark { width: 12mm; height: 12mm; font-size: 7mm; }
.sponsor-poster[data-size="a5"] .poster-mark { width: 8mm; height: 8mm; font-size: 4.6mm; }
.sponsor-poster .poster-title-block { margin-top: 6mm; }
.sponsor-poster[data-size="a5"] .poster-title-block { margin-top: 3.2mm; }
.sponsor-poster .poster-title { font-size: 10mm; line-height: 1.08; }
.sponsor-poster[data-size="a5"] .poster-title { font-size: 5.8mm; }
.sponsor-poster[data-lang="ne"] .poster-title { font-size: 11.5mm; line-height: 1.18; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-title { font-size: 6.8mm; line-height: 1.22; }
.sponsor-poster .poster-title-ne { font-size: 6.2mm; line-height: 1.25; margin-top: 1.5mm; }
.sponsor-poster[data-size="a5"] .poster-title-ne { font-size: 4.1mm; margin-top: 1mm; }
.sponsor-poster .poster-lead { font-size: 3.5mm; line-height: 1.42; margin-top: 2.8mm; max-width: 155mm; }
.sponsor-poster[data-size="a5"] .poster-lead { font-size: 2.3mm; line-height: 1.35; margin-top: 1.8mm; max-width: none; }
.sponsor-poster[data-lang="ne"] .poster-lead { font-size: 4.2mm; line-height: 1.5; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-lead { font-size: 2.8mm; line-height: 1.45; }
.sponsor-poster .poster-lead-ne { font-size: 2.9mm; line-height: 1.5; margin-top: 0.8mm; }
.sponsor-poster[data-size="a5"] .poster-lead-ne { font-size: 2.1mm; line-height: 1.42; margin-top: 0.5mm; }
.sponsor-poster .poster-scan { font-size: 3.1mm; line-height: 1.4; margin-top: 2mm; }
.sponsor-poster[data-size="a5"] .poster-scan { font-size: 2.25mm; line-height: 1.35; margin-top: 1.2mm; }
.sponsor-poster[data-lang="ne"] .poster-scan { font-size: 3.9mm; line-height: 1.45; margin-top: 2.4mm; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-scan { font-size: 2.75mm; margin-top: 1.4mm; }
.sponsor-poster .poster-scan-ne { font-size: 2.8mm; line-height: 1.45; margin-top: 0.8mm; }
.sponsor-poster[data-size="a5"] .poster-scan-ne { font-size: 2.05mm; margin-top: 0.5mm; }
.sponsor-poster .poster-grid { margin-top: 4mm; gap: 3mm; }
.sponsor-poster[data-size="a5"] .poster-grid { margin-top: 2.5mm; gap: 2.2mm; }
.sponsor-poster .poster-card { padding: 3mm; border-radius: 2mm; }
.sponsor-poster[data-size="a5"] .poster-card { padding: 1.8mm; border-radius: 1.4mm; }
.sponsor-poster .poster-card-head { gap: 1.8mm; }
.sponsor-poster[data-size="a5"] .poster-card-head { gap: 1mm; }
.sponsor-poster .poster-icon { width: 7mm; height: 7mm; }
.sponsor-poster[data-size="a5"] .poster-icon { width: 4mm; height: 4mm; }
.sponsor-poster .poster-name { font-size: 3.6mm; line-height: 1.2; }
.sponsor-poster[data-size="a5"] .poster-name { font-size: 2.35mm; }
.sponsor-poster[data-lang="ne"] .poster-name { font-size: 4.2mm; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-name { font-size: 2.75mm; }
.sponsor-poster .poster-qr { margin-top: 2.2mm; max-width: 28mm; }
.sponsor-poster[data-size="a5"] .poster-qr { margin-top: 1.3mm; max-width: 20mm; }
.sponsor-poster[data-lang="ne"] .poster-qr { max-width: 31mm; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-qr { max-width: 23mm; }
.sponsor-poster .poster-label { font-size: 2mm; line-height: 1.2; letter-spacing: 0.22mm; margin-top: 2mm; }
.sponsor-poster[data-size="a5"] .poster-label { font-size: 1.5mm; letter-spacing: 0.15mm; margin-top: 1.2mm; }
.sponsor-poster .poster-payto { font-size: 3.6mm; line-height: 1.2; margin-top: 0.4mm; }
.sponsor-poster[data-size="a5"] .poster-payto { font-size: 2.4mm; margin-top: 0.2mm; }
.sponsor-poster .poster-holder { font-size: 2.5mm; line-height: 1.32; margin-top: 1mm; }
.sponsor-poster[data-size="a5"] .poster-holder { font-size: 1.8mm; line-height: 1.25; margin-top: 0.6mm; }
.sponsor-poster[data-lang="ne"] .poster-holder { font-size: 2.85mm; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-holder { font-size: 2mm; }
.sponsor-poster .poster-check { font-size: 2.5mm; line-height: 1.32; margin-top: 0.6mm; font-weight: 700; }
.sponsor-poster[data-size="a5"] .poster-check { font-size: 1.8mm; line-height: 1.25; margin-top: 0.4mm; }
.sponsor-poster[data-lang="ne"] .poster-check { font-size: 2.85mm; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-check { font-size: 2mm; }
.sponsor-poster .poster-holder + .poster-holder,
.sponsor-poster .poster-check + .poster-check { margin-top: 0.2mm; }
.sponsor-poster .poster-footer { margin-top: 4mm; padding-top: 2.5mm; }
.sponsor-poster[data-size="a5"] .poster-footer { margin-top: 2.5mm; padding-top: 1.5mm; }
.sponsor-poster .poster-note { font-size: 2.6mm; line-height: 1.4; }
.sponsor-poster[data-size="a5"] .poster-note { font-size: 1.8mm; line-height: 1.3; }
.sponsor-poster[data-lang="ne"] .poster-note { font-size: 2.85mm; line-height: 1.45; }
.sponsor-poster[data-size="a5"][data-lang="ne"] .poster-note { font-size: 2mm; line-height: 1.4; }
.sponsor-poster .poster-note-ne { font-size: 2.4mm; line-height: 1.5; margin-top: 0.4mm; }
.sponsor-poster[data-size="a5"] .poster-note-ne { font-size: 1.75mm; line-height: 1.4; margin-top: 0.3mm; }
@media print {
  .sponsor-poster[data-size="a4"] .poster-sheet { border-width: 3mm; }
  .sponsor-poster[data-size="a5"] .poster-sheet { border-width: 2mm; }
}
`;

export default async function SponsorPosterPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const size = resolveSponsorPosterSize(params.size);
  const lang = resolveSponsorPosterLang(params.lang);
  const en = dictionaries.en.sponsorPoster;
  const ne = dictionaries.ne.sponsorPoster;
  const ui = lang === "ne" ? ne : en;
  const showEn = lang !== "ne";
  const showNe = lang !== "en";
  const both = lang === "both";
  const cardText = lang === "ne" ? ne : en;
  const shown = DIRECT_SPONSORS.filter((item) => !item.hidden);

  return (
    <div className="min-h-screen bg-paper px-3 py-5 print:bg-white print:p-0">
      <div
        className={
          "sponsor-poster mx-auto " +
          (size === "A5" ? "max-w-[138mm]" : "max-w-[190mm]")
        }
        data-size={size.toLowerCase()}
        data-lang={lang}
      >
        <style>{`${sponsorPosterPageRule(size)}\n${POSTER_CSS}`}</style>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/support"
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink-soft hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" /> {ui.back}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-soft">
              <Printer className="h-4 w-4" /> {ui.printHint}
            </span>
            <PrintPosterButton label={ui.print} />
          </div>
        </div>

        <form
          method="get"
          className="mb-4 grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 print:hidden"
        >
          <label className="text-[12px] font-semibold text-ink-soft">
            {ui.sizeLabel}
            <select name="size" defaultValue={size} className="field mt-1">
              {SPONSOR_POSTER_SIZES.map((value) => (
                <option key={value} value={value}>
                  {ui[SIZE_LABEL_KEYS[value]]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[12px] font-semibold text-ink-soft">
            {ui.langLabel}
            <select name="lang" defaultValue={lang} className="field mt-1">
              {SPONSOR_POSTER_LANGS.map((value) => (
                <option key={value} value={value}>
                  {ui[LANG_LABEL_KEYS[value]]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="btn btn-outline min-h-11 px-4 text-[13px] sm:col-span-2"
          >
            {ui.update}
          </button>
        </form>

        <article className="poster-sheet relative overflow-hidden rounded-2xl border-4 border-blood bg-white text-ink shadow-xl print:rounded-none print:shadow-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="poster-brand font-extrabold uppercase tracking-[0.18em] text-blood">
                RagatLive
              </p>
              <p className="poster-website font-medium text-ink-soft">
                {en.website}
              </p>
            </div>
            <span className="poster-mark grid shrink-0 place-items-center rounded-full bg-blood font-black text-white">
              +
            </span>
          </div>

          <div className="poster-title-block">
            <h1 className="poster-title font-black tracking-tight text-ink">
              {showEn ? en.title : ne.title}
            </h1>
            {both && (
              <p className="poster-title-ne font-bold text-blood">{ne.title}</p>
            )}
            {showEn && (
              <p className="poster-lead font-medium text-ink-soft">{en.lead}</p>
            )}
            {showNe && (
              <p
                className={
                  (both ? "poster-lead-ne" : "poster-lead") +
                  " font-medium text-ink-soft"
                }
              >
                {ne.lead}
              </p>
            )}
            {showEn && (
              <p className="poster-scan font-bold text-ink">{en.scan}</p>
            )}
            {showNe && (
              <p
                className={
                  (both ? "poster-scan-ne" : "poster-scan") +
                  (both ? " font-semibold text-ink-soft" : " font-bold text-ink")
                }
              >
                {ne.scan}
              </p>
            )}
          </div>

          <ul className="poster-grid grid grid-cols-2">
            {shown.map((item) => (
              <li
                key={item.id}
                className="poster-card break-inside-avoid rounded-xl border border-line bg-paper/70"
              >
                <div className="poster-card-head flex items-center">
                  {/* eslint-disable-next-line @next/next/no-img-element -- small brand mark */}
                  <img
                    src={item.iconSrc}
                    alt=""
                    width={96}
                    height={96}
                    aria-hidden="true"
                    className="poster-icon h-8 w-8 object-contain"
                  />
                  <p className="poster-name font-bold text-ink">{item.name}</p>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- the code must stay exact */}
                <img
                  src={item.qrSrc}
                  srcSet={item.qrSrcSet}
                  sizes="(min-width: 640px) 300px, 300px"
                  width={item.width}
                  height={item.height}
                  alt={`${item.name} QR code`}
                  className="poster-qr mx-auto block h-auto w-full"
                />
                <p className="poster-label font-bold uppercase text-ink-soft">
                  {item.accountNumber
                    ? cardText.account
                    : item.mobileNumber
                      ? cardText.mobile
                      : cardText.wallet}
                </p>
                <p className="poster-payto tabular font-extrabold tracking-tight text-ink">
                  {item.payTo}
                </p>
                {item.holder && showEn && (
                  <p className="poster-holder leading-snug text-ink-soft">
                    {en.holder.replace("{name}", item.holder)}
                  </p>
                )}
                {item.holder && showNe && (
                  <p className="poster-holder leading-snug text-ink-soft">
                    {ne.holder.replace("{name}", item.holder)}
                  </p>
                )}
                {item.bank && showEn && (
                  <p className="poster-holder leading-snug text-ink-soft">
                    {(en.bankName ?? en.bank ?? en.accountBank).replace(
                      "{name}",
                      item.bank,
                    )}
                  </p>
                )}
                {item.bank && showNe && (
                  <p className="poster-holder leading-snug text-ink-soft">
                    {(ne.bankName ?? ne.bank ?? ne.accountBank).replace(
                      "{name}",
                      item.bank,
                    )}
                  </p>
                )}
                {item.holder && showEn && (
                  <p className="poster-check leading-snug text-blood">
                    {en.accountCheck.replace("{name}", item.holder)}
                  </p>
                )}
                {item.holder && showNe && (
                  <p className="poster-check leading-snug text-blood">
                    {ne.accountCheck.replace("{name}", item.holder)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <div className="poster-footer border-t border-line">
            {showEn && (
              <p className="poster-note font-medium text-ink-soft">
                {en.note}
              </p>
            )}
            {showNe && (
              <p
                className={
                  (both ? "poster-note-ne" : "poster-note") +
                  " font-medium text-ink-soft"
                }
              >
                {ne.note}
              </p>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
