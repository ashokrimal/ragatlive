"use client";

import { useEffect, useState } from "react";
import { useLang } from "./LanguageProvider";

export function DonorProofUpload() {
  const { t } = useLang();
  const [hasProof, setHasProof] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "busy" | "error" | "saved" | "deleted" | "verify">("idle");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/donors/proof", { cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401) {
          setStatus("verify");
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { hasProof?: boolean };
        setHasProof(Boolean(data.hasProof));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setStatus("busy");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/donors/proof", { method: "POST", body: form });
      if (!res.ok) {
        setStatus("error");
        return;
      }
      setHasProof(true);
      setFile(null);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  async function remove() {
    setStatus("busy");
    try {
      const res = await fetch("/api/donors/proof", { method: "DELETE" });
      if (!res.ok) {
        setStatus("error");
        return;
      }
      setHasProof(false);
      setStatus("deleted");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="card p-5">
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-soft">
        {t.requestStatus.proofTitle}
      </p>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
        {t.requestStatus.proofBody}
      </p>
      {status === "verify" ? (
        <p className="mt-3 text-[12px] text-ink-soft">
          {t.requestStatus.proofNeedVerify}
        </p>
      ) : hasProof ? (
        <div className="mt-3 space-y-2">
          <p className="text-[12px] font-semibold text-safe">
            {t.requestStatus.proofSaved}
          </p>
          <button
            type="button"
            onClick={remove}
            disabled={status === "busy"}
            className="btn btn-outline min-h-10 px-3 text-[12px]"
          >
            {t.requestStatus.proofDelete}
          </button>
        </div>
      ) : (
        <form onSubmit={upload} className="mt-3 space-y-2">
          <label className="block text-[12px] text-ink-soft">
            {t.requestStatus.proofChoose}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-[12px]"
            />
          </label>
          {status === "error" && (
            <p className="text-[11px] font-medium text-blood">
              {t.requestStatus.proofError}
            </p>
          )}
          {status === "deleted" && (
            <p className="text-[11px] font-medium text-safe">
              {t.requestStatus.proofDeleted}
            </p>
          )}
          <button
            type="submit"
            disabled={!file || status === "busy"}
            className="btn btn-blood min-h-10 px-3 text-[12px] disabled:opacity-60"
          >
            {t.requestStatus.proofUpload}
          </button>
        </form>
      )}
    </div>
  );
}