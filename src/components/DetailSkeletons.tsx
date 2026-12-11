import { LoadingShell } from "./PageSkeletons";
import {
  Skeleton,
  SkeletonButton,
  SkeletonCard,
  SkeletonCircle,
  SkeletonText,
} from "./Skeleton";

export function DonorSkeleton() {
  return (
    <LoadingShell>
      <section className="hero-grid overflow-hidden rounded-2xl bg-ink p-6 text-white sm:p-9">
        <Skeleton className="h-3 w-40 bg-white/15" />
        <Skeleton className="mt-4 h-11 w-full max-w-2xl bg-white/20" />
        <Skeleton className="mt-3 h-11 w-2/3 max-w-xl bg-white/20" />
        <SkeletonText lines={2} className="mt-4 max-w-xl" lineClassName="bg-white/15" />
        <div className="mt-6 grid max-w-lg grid-cols-3 gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-xl border border-white/15 bg-white/5 p-3">
              <Skeleton className="h-7 w-12 bg-white/20" />
              <Skeleton className="mt-2 h-2.5 w-16 bg-white/15" />
            </div>
          ))}
        </div>
      </section>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_320px]">
        <div className="card p-5 sm:p-6">
          <Skeleton className="h-5 w-48" />
          <SkeletonText lines={2} className="mt-3 max-w-lg" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index}>
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-2 h-11 w-full" />
              </div>
            ))}
          </div>
          <SkeletonButton className="mt-6 w-48" />
        </div>

        <aside className="space-y-4">
          <SkeletonCard className="h-40" />
          <SkeletonCard className="h-64" />
          <SkeletonCard className="h-24" />
        </aside>
      </div>

      <div className="mt-8 rounded-2xl border border-line bg-white p-5">
        <Skeleton className="h-4 w-56" />
        <Skeleton className="mt-2 h-3 w-72" />
      </div>
    </LoadingShell>
  );
}

export function DonorProfileSkeleton() {
  return (
    <LoadingShell className="max-w-3xl">
      <Skeleton className="h-8 w-40" />
      <section className="card mt-4 overflow-hidden">
        <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-6 w-32 rounded-full" />
              <Skeleton className="mt-3 h-9 w-2/3" />
              <Skeleton className="mt-3 h-3 w-40" />
              <Skeleton className="mt-3 h-6 w-36 rounded-full" />
            </div>
            <Skeleton className="h-16 w-16 rounded-2xl" />
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-line border-t border-line bg-white">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="px-3 py-4">
              <Skeleton className="mx-auto h-6 w-14" />
              <Skeleton className="mx-auto mt-2 h-2.5 w-20" />
            </div>
          ))}
        </div>
        <div className="space-y-4 p-6">
          <SkeletonText lines={2} />
          <Skeleton className="h-3 w-56" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <SkeletonButton className="w-52" />
        </div>
      </section>
    </LoadingShell>
  );
}

export function RequestStatusSkeleton() {
  return (
    <LoadingShell className="max-w-4xl">
      <Skeleton className="h-3 w-36" />
      <Skeleton className="mt-3 h-10 w-full max-w-xl" />
      <div className="mt-4 flex flex-wrap gap-2">
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-20 rounded-full" />
        <Skeleton className="h-7 w-28 rounded-full" />
      </div>

      <section className="card mt-6 overflow-hidden">
        <div className="bg-gradient-to-br from-blood-soft via-white to-canvas p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Skeleton className="h-3 w-28" />
              <Skeleton className="mt-2 h-9 w-56" />
              <Skeleton className="mt-2 h-3 w-40" />
            </div>
            <Skeleton className="h-12 w-28 rounded-lg" />
          </div>
        </div>
        <div className="grid gap-4 border-t border-line bg-white p-5 sm:grid-cols-2 sm:p-7">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index}>
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="mt-2 h-4 w-36" />
            </div>
          ))}
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <SkeletonCard className="h-44" />
          <SkeletonCard className="h-64" />
        </div>
        <aside className="space-y-4">
          <SkeletonCard className="h-40" />
          <SkeletonCard className="h-32" />
        </aside>
      </div>
    </LoadingShell>
  );
}

export function ContributorsSkeleton() {
  return (
    <LoadingShell className="w-full">
      <section className="hero-grid bg-ink">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16">
          <Skeleton className="h-7 w-48 rounded-full bg-white/15" />
          <Skeleton className="mt-5 h-14 w-full max-w-xl bg-white/20" />
          <SkeletonText lines={3} className="mt-4 max-w-2xl" lineClassName="bg-white/15" />
          <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-white/15 bg-white/5 p-4">
                <Skeleton className="h-2.5 w-16 bg-white/15" />
                <Skeleton className="mt-2 h-6 w-12 bg-white/20" />
              </div>
            ))}
          </div>
          <div className="mt-6 flex gap-2">
            <SkeletonButton className="bg-white/20" />
            <SkeletonButton className="bg-white/15" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-7 w-40" />
          </div>
          <Skeleton className="h-3 w-52" />
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-line bg-white p-5">
              <div className="flex items-start gap-4">
                <Skeleton className="h-14 w-14 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="mt-2 h-3 w-24" />
                </div>
                <div className="text-right">
                  <Skeleton className="ml-auto h-6 w-10" />
                  <Skeleton className="mt-1 h-2.5 w-14" />
                </div>
              </div>
              <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
              <Skeleton className="mt-3 h-3 w-2/3" />
              <div className="mt-3 flex gap-2">
                <Skeleton className="h-7 w-20 rounded-md" />
                <Skeleton className="h-7 w-24 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </LoadingShell>
  );
}
