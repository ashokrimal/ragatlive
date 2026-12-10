"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { Logo } from "./Logo";

export function SiteHeader() {
  const { t } = useLang();
  const links = [
    { href: "/", label: t.nav.liveBoard },
    { href: "/donor", label: t.nav.becomeDonor },
    { href: "/donors", label: t.nav.donors },
    { href: "/blood-banks", label: t.nav.bloodBanks },
    { href: "/bots", label: t.nav.bots },
    { href: "/contributors", label: t.nav.contributors },
    { href: "/support", label: t.nav.support },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        <Logo />

        <nav
          aria-label="Primary"
          className="hidden items-center gap-4 md:flex lg:gap-7"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center whitespace-nowrap shrink-0 text-[13px] font-medium text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center">
          <Link
            href="/request"
            className="btn btn-blood min-h-11 px-4 text-[13px] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            {t.nav.needBlood}
          </Link>
        </div>
      </div>
    </header>
  );
}
