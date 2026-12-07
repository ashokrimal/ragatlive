"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";

export function SiteHeader() {
  const { t } = useLang();
  const links = [
    { href: "/", label: t.nav.liveBoard },
    { href: "/donor", label: t.nav.becomeDonor },
    { href: "/contributors", label: t.nav.contributors },
    { href: "/support", label: t.nav.support },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-blush hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Link href="/request" className="btn btn-blood min-h-10 px-3.5 text-[13px] sm:px-4">
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            {t.nav.needBlood}
          </Link>
        </div>
      </div>
    </header>
  );
}
