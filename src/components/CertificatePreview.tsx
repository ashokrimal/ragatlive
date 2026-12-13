"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2, ShieldCheck } from "lucide-react";

import { getActiveCountryPack } from "@/data/countries";
import { isValidPhoneInput } from "@/shared/utils";

const COUNTRY = getActiveCountryPack();

export function CertificatePreview({ donorId }: { donorId: string }) {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [filename, setFilename] = useState("ragatlive-certificate.pdf");

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  async function preview(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!isValidPhoneInput(phone)) {
      setError(`Enter the ${COUNTRY.demonym} mobile number you registered with.`);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/donors/${donorId}/certificate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not build the certificate.");
        return;
      }
      const blob = await res.blob();
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
      setFilename(`ragatlive-certificate-${donorId.slice(0, 8)}.pdf`);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blood-soft text-blood">
          <FileText className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-ink">Your donation certificate</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            Preview the certificate before you download it. Enter the number you
            registered with so only you can generate it.
          </p>
        </div>
      </div>

      <form onSubmit={preview} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="certificate-phone">
          Registered phone number
        </label>
        <input
          id="certificate-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="98XXXXXXXX"
          className="input min-h-11 flex-1"
        />
        <button
          type="submit"
          disabled={loading}
          className="btn btn-blood min-h-11 px-4 text-[13px]"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileText className="h-4 w-4" />
          )}
          Preview PDF
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-blood">
          {error}
        </p>
      )}

      {url && (
        <div className="mt-4 space-y-3">
          <iframe
            src={url}
            title="Certificate preview"
            className="h-[360px] w-full rounded-xl border border-line bg-white"
          />
          <a href={url} download={filename} className="btn btn-outline min-h-11 px-4 text-[13px]">
            <Download className="h-4 w-4" />
            Download PDF
          </a>
          <p className="flex items-center gap-1.5 text-[11px] text-ink-soft">
            <ShieldCheck className="h-3.5 w-3.5 text-safe" />
            The certificate is self-reported. It is not proof of a transfusion.
          </p>
        </div>
      )}
    </div>
  );
}
