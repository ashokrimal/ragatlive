"use client";

import Link from "next/link";
import { Keyboard } from "lucide-react";
import { GithubMark } from "./GithubMark";
import { REPO_URL } from "@/shared/contributors";
import { OPEN_SHORTCUTS_EVENT } from "./GlobalShortcuts";
import { useLang } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";

export function SiteFooter() {
  const { t } = useLang();
  return (
    <footer className="mt-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 [&>*]:min-w-0 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr] md:gap-10 md:py-12">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
            {t.home.footerTagline}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <LanguageToggle />
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent(OPEN_SHORTCUTS_EVENT))
              }
              className="hidden min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-white px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-ink/30 hover:text-ink sm:pointer-fine:inline-flex"
            >
              <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t.shortcuts.buttonLabel}</span>
              <kbd className="rounded border border-line bg-paper px-1 font-mono text-[10px] text-ink-soft">
                ?
              </kbd>
            </button>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">
            {t.home.footerUseHeading}
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/">
                {t.nav.liveBoard}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/request">
                {t.board.postARequest}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/donor">
                {t.nav.becomeDonor}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/donors">
                {t.nav.findDonors}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/blood-banks">
                {t.nav.bloodBanks}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/blood-bank-stock">
                {t.nav.bloodBankStock}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/bots">
                {t.home.footerBots}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/discord">
                {t.home.footerDiscord}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/telegram">
                {t.home.footerTelegram}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/whatsapp">
                {t.home.footerWhatsapp}
              </Link>
            </li>
            <li>
              <Link className="underline-offset-4 hover:text-blood hover:underline" href="/whatsapp#discord">
                {t.home.footerDiscord}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-ink">
            {t.home.footerOpenSourceHeading}
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
            <li>MIT licensed · Self-hostable</li>
            <li>
              <a
                className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:text-blood hover:underline"
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <GithubMark className="h-4 w-4" /> {t.home.footerRepo}
              </a>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/contributors">
                {t.nav.contributors}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/support">
                {t.nav.support}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/limitations">
                {t.home.footerLimitations}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/terms-of-service">
                {t.home.footerTerms}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/privacy-policy">
                {t.home.footerPrivacy}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/request/data">
                {t.home.footerRequestData}
              </Link>
            </li>
            <li>
              <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:text-blood hover:underline" href="/donor/privacy">
                {t.home.footerDonorPrivacy}
              </Link>
            </li>
            <li className="pt-2 text-xs text-ink-soft">
              {t.home.footerPrivacyNote}
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line/80">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {new Date().getFullYear()} {t.home.footerBottomLeft}
          </p>
          <p>{t.home.footerBottomRight}</p>
        </div>
      </div>
    </footer>
  );
}
