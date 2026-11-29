import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Clock3, PhoneCall, ShieldCheck } from "lucide-react";
import { RequestForm } from "@/components/RequestForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Post a blood request",
  description:
    "Post an emergency blood request in 30 seconds. No account, no app — a live shareable status link is created instantly.",
};

export default function RequestPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" /> Back to the live board
        </Link>

        <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-blood-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-blood">
              <span className="live-dot" /> Emergency request
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Find blood, fast.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
              Four fields and a phone number is all it takes. You&apos;ll get a
              live link to share on WhatsApp that updates the moment you mark it
              fulfilled.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-[12px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5 text-blood" /> Live in ~30 seconds
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-safe" /> Number hidden on close
            </span>
            <span className="inline-flex items-center gap-1.5">
              <PhoneCall className="h-3.5 w-3.5 text-ink" /> No sign-up
            </span>
          </div>
        </div>

        <div className="mt-7">
          <RequestForm />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
