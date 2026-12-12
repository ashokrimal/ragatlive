"use client";

export function PrintPosterButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-blood min-h-11 px-4 text-[13px]"
    >
      {label}
    </button>
  );
}
