"use client";

import Link from "next/link";
import { ArrowLeft, Droplet, Phone, Plus, Users } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/components/LanguageProvider";

export default function NotFound() {
  const { t } = useLang();
  const n = t.notFound;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center"
      >
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-blood-soft text-blood">
          <Droplet className="h-6 w-6" fill="currentColor" aria-hidden />
        </span>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
          {n.eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
          {n.title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{n.body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/blood-banks" className="btn btn-blood text-[13px]">
            <Phone className="h-4 w-4" aria-hidden /> {n.bloodBanks}
          </Link>
          <Link href="/request" className="btn btn-outline text-[13px]">
            <Plus className="h-4 w-4" aria-hidden /> {n.request}
          </Link>
          <Link href="/donor" className="btn btn-outline text-[13px]">
            <Users className="h-4 w-4" aria-hidden /> {n.donor}
          </Link>
          <Link href="/" className="btn btn-outline text-[13px]">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {n.board}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
