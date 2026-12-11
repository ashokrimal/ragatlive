import { cn } from "@/shared/utils";

/**
 * A quiet placeholder for content that is still loading. Every shape is hidden
 * from assistive technology; the page-level `role="status"` carries the
 * announcement instead.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

export function SkeletonText({
  lines = 3,
  className,
  lineClassName,
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  return (
    <div aria-hidden="true" className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className={cn(
            "skeleton h-3",
            index === lines - 1 && lines > 1 ? "w-4/5" : "w-full",
            lineClassName,
          )}
        />
      ))}
    </div>
  );
}

export function SkeletonButton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-11 w-32 rounded-lg", className)} />;
}

export function SkeletonCircle({ className }: { className?: string }) {
  return <Skeleton className={cn("h-10 w-10 rounded-full", className)} />;
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("card p-4", className)}>
      <Skeleton className="h-4 w-1/3" />
      <SkeletonText lines={2} className="mt-3" />
    </div>
  );
}
