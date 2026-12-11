import type { ReactNode } from "react";

import { cn } from "@/shared/utils";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import {
  Skeleton,
  SkeletonButton,
  SkeletonCard,
  SkeletonCircle,
  SkeletonText,
} from "./Skeleton";

export function LoadingShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="min-h-screen bg-paper hinge-aware">
      <SiteHeader />
      <main
        id="main-content"
        tabIndex={-1}
        aria-busy="true"
        className={cn(
          "mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12",
          className,
        )}
      >
        <p role="status" className="sr-only">
          Loading…
        </p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

function StatsSkeleton({ dark = false }: { dark?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className={cn(
            "rounded-xl border p-4",
            dark ? "border-white/15 bg-white/5" : "border-line bg-white",
          )}
        >
          <Skeleton
            className={cn("h-7 w-14", dark && "bg-white/20")}
          />
          <Skeleton
            className={cn("mt-2 h-2.5 w-20", dark && "bg-white/15")}
          />
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <LoadingShell className="w-full">
      <section className="border-b border-line bg-paper">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12">
          <div className="flex items-center justify-between gap-4 border-b border-line/80 pb-4">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-11 w-28" />
          </div>
          <div className="mt-8 grid gap-10 lg:mt-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
            <div>
              <Skeleton className="h-14 w-full max-w-xl" />
              <Skeleton className="mt-3 h-14 w-4/5" />
              <Skeleton className="mt-4 h-4 w-40" />
              <SkeletonText lines={2} className="mt-5 max-w-xl" />
              <div className="mt-7 flex flex-wrap gap-3">
                <SkeletonButton className="h-12 w-40" />
                <SkeletonButton className="h-12 w-40" />
                <SkeletonButton className="h-12 w-36" />
              </div>
              <Skeleton className="mt-6 h-3 w-64" />
            </div>
            <Skeleton className="min-h-[300px] rounded-2xl lg:min-h-[420px]" />
          </div>
          <div className="mt-10">
            <StatsSkeleton />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Skeleton className="h-3 w-40" />
            <Skeleton className="mt-2 h-8 w-64" />
            <Skeleton className="mt-2 h-3 w-72" />
          </div>
          <div className="flex gap-2">
            <SkeletonButton className="w-32" />
            <SkeletonButton className="w-36" />
          </div>
        </div>
        <Skeleton className="mt-6 h-12 w-full rounded-xl" />
        <div className="mt-3 rounded-xl border border-line bg-white p-4">
          <Skeleton className="h-11 w-full" />
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
        <Skeleton className="mt-4 h-3 w-48" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
          <SkeletonCard className="h-56" />
        </div>
      </section>
    </LoadingShell>
  );
}

export function DonorsSkeleton() {
  return (
    <LoadingShell>
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-9">
          <Skeleton className="h-6 w-52 rounded-full" />
          <Skeleton className="mt-4 h-10 w-full max-w-2xl" />
          <Skeleton className="mt-3 h-10 w-2/3 max-w-xl" />
          <SkeletonText lines={2} className="mt-4 max-w-2xl" />
          <div className="mt-5 flex flex-wrap gap-3">
            <SkeletonButton className="w-44" />
            <SkeletonButton className="w-36" />
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-white">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="px-4 py-4">
              <Skeleton className="mx-auto h-6 w-12" />
              <Skeleton className="mx-auto mt-2 h-2.5 w-20" />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div className="flex items-center gap-2">
          <SkeletonCircle className="h-4 w-4" />
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="card mt-3 divide-y divide-line p-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 px-3 py-3">
              <SkeletonCircle className="h-8 w-8" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="mt-1.5 h-2.5 w-24" />
              </div>
              <Skeleton className="h-6 w-10" />
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center gap-2">
          <SkeletonCircle className="h-4 w-4" />
          <Skeleton className="h-5 w-40" />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <SkeletonCard key={index} className="h-32" />
          ))}
        </div>
      </section>
    </LoadingShell>
  );
}

export function BloodBanksSkeleton() {
  return (
    <LoadingShell className="py-8 sm:py-12">
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-9">
          <Skeleton className="h-6 w-44 rounded-full" />
          <Skeleton className="mt-4 h-10 w-full max-w-xl" />
          <SkeletonText lines={2} className="mt-4 max-w-2xl" />
          <Skeleton className="mt-3 h-12 w-full max-w-2xl rounded-lg" />
        </div>
      </section>

      <div className="mt-6 rounded-2xl border border-line bg-white p-4 sm:p-5">
        <Skeleton className="h-11 w-full" />
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className="rounded-xl border border-line bg-white p-4 sm:p-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-2 h-3 w-1/2" />
              </div>
              <Skeleton className="h-10 w-24 rounded-lg" />
            </div>
            <div className="mt-4 flex gap-2">
              <Skeleton className="h-7 w-24 rounded-full" />
              <Skeleton className="h-7 w-20 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </LoadingShell>
  );
}
