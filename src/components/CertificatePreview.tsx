"use client";

import { useEffect, useState } from "react";
import { Download, FileText, Loader2, ShieldCheck } from "lucide-react";

import { getActiveCountryPack } from "@/data/countries";
import { isValidPhoneInput } from "@/shared/utils";
import { fill } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";

const COUNTRY = getActiveCountryPack();

export function CertificatePreview({ donorId }: { donorId: string }) {
  const { t } = useLang();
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
      setError(fill(t.certificate.errorInvalid, { demonym: COUNTRY.demonym }));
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
        setError(data.error ?? t.certificate.errorBuild);
        return;
      }
      const blob = await res.blob();
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
      setFilename(`ragatlive-certificate-${donorId.slice(0, 8)}.pdf`);
    } catch {
      setError(t.certificate.errorNetwork);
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
          <h2 className="text-lg font-bold text-ink">{t.certificate.title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            {t.certificate.body}
          </p>
        </div>
      </div>

      <form onSubmit={preview} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="certificate-phone">
          {t.certificate.phoneLabel}
        </label>
        <input
          id="certificate-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder={t.certificate.phonePlaceholder}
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
          {t.certificate.preview}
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
            title={t.certificate.iframeTitle}
            className="h-[360px] w-full rounded-xl border border-line bg-white"
          />
          <a href={url} download={filename} className="btn btn-outline min-h-11 px-4 text-[13px]">
            <Download className="h-4 w-4" />
            {t.certificate.download}
          </a>
          <p className="flex items-center gap-1.5 text-[11px] text-ink-soft">
            <ShieldCheck className="h-3.5 w-3.5 text-safe" />
            {t.certificate.note}
          </p>
        </div>
      )}
    </div>
  );
}
