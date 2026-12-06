import Link from "next/link";
import { MessageCircle, Plus } from "lucide-react";
import { Logo } from "./Logo";

const links = [
  { href: "/", label: "Live board" },
  { href: "/donor", label: "Become a donor" },
  { href: "/whatsapp", label: "WhatsApp bot" },
  { href: "/contributors", label: "Contributors" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/whatsapp"
            className="btn btn-outline hidden h-9 min-h-9 px-3 text-[13px] sm:inline-flex md:hidden lg:inline-flex"
          >
            <MessageCircle className="h-4 w-4 text-safe" />
            WhatsApp
          </Link>
          <Link href="/request" className="btn btn-blood min-h-10 px-3.5 text-[13px] sm:px-4">
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            Need blood
          </Link>
        </div>
      </div>
    </header>
  );
}
