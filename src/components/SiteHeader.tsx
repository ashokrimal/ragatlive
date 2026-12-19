"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Plus, X } from "lucide-react";
import { useLang } from "./LanguageProvider";
import { AccessibilitySettings } from "./AccessibilitySettings";
import { Logo } from "./Logo";

export function SiteHeader() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  // Top-level journeys only. Secondary pages (donor directory, blood banks,
  // contributors) stay reachable from the footer.
  const links = [
    { href: "/", label: t.nav.liveBoard },
    { href: "/donor", label: t.nav.becomeDonor },
    { href: "/bots", label: t.nav.bots },
    { href: "/support", label: t.nav.support },
  ];

  const mobileLinks = links;

  // Close the mobile menu on Escape and lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <header className="sticky top-[env(safe-area-inset-top)] z-40 border-b border-line bg-white/95 backdrop-blur-sm pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo hideTextOnSmall />

        <nav
          aria-label={t.nav.primary}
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

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden md:block">
            <AccessibilitySettings labelClassName="hidden lg:inline" />
          </div>

          <button
            type="button"
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-lg border border-line-strong text-ink-soft transition-colors hover:bg-paper hover:text-ink md:hidden"
          >
            {open ? (
              <X className="h-5 w-5" aria-hidden />
            ) : (
              <Menu className="h-5 w-5" aria-hidden />
            )}
            <span className="sr-only">
              {open ? t.nav.closeMenu : t.nav.openMenu}
            </span>
          </button>

          <Link
            href="/request"
            className="btn btn-blood min-h-11 px-4 text-[13px] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
            {t.nav.needBlood}
          </Link>
        </div>
      </div>

      {open && (
        <div
          id="mobile-nav"
          className="border-t border-line bg-white md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.mobileNav}
        >
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-6">
            {mobileLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-line pt-2">
              <AccessibilitySettings className="w-full justify-start" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
