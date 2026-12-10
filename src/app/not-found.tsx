import Link from "next/link";
import { ArrowLeft, Droplet } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-blood-soft text-blood">
          <Droplet className="h-6 w-6" fill="currentColor" />
        </span>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
          404 · Request not found
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">
          This live link doesn&apos;t exist.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          The short code may be mistyped, or the request was removed. Head back to
          the board to see what&apos;s active right now.
        </p>
        <Link href="/" className="btn btn-blood mt-6 text-[13px]">
          <ArrowLeft className="h-4 w-4" /> Back to the live board
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
