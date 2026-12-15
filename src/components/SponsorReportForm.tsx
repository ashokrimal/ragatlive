"use client";

import { useEffect, useState } from "react";
import { Check, Send } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

const METHODS = [
  { id: "esewa", key: "reportMethodEsewa" },
  { id: "khalti", key: "reportMethodKhalti" },
  { id: "connectips", key: "reportMethodConnectips" },
  { id: "global-ime", key: "reportMethodGlobalIme" },
  { id: "github", key: "reportMethodGithub" },
  { id: "kofi", key: "reportMethodKofi" },
  { id: "other", key: "reportMethodOther" },
] as const;

const NAME_MAX = 60;
const MESSAGE_MAX = 140;
const MAX_AMOUNT = 1_000_000;

const fieldClass =
  "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-[14px] text-ink outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft";

function todayLocal(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Short form for a donor who has no GitHub account. The report goes to
 * `/api/sponsor-reports` as PENDING and stays off the supporter wall until the
 * owner confirms the money arrived.
 */
export function SponsorReportForm() {
  const { t } = useLang();
  const s = t.support;

  const [method, setMethod] = useState("");
  const [reportedOn, setReportedOn] = useState("");
  const [amount, setAmount] = useState("");
  const [donorName, setDonorName] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  // Fill the date after mount so the server and the browser never disagree.
  useEffect(() => {
    setReportedOn(todayLocal());
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    if (!method) {
      setStatus("error");
      setError(s.reportInvalidMethod);
      return;
    }
    if (!reportedOn || reportedOn > todayLocal()) {
      setStatus("error");
      setError(s.reportInvalidDate);
      return;
    }
    let amountValue: number | null = null;
    if (amount.trim() !== "") {
      const value = Number(amount);
      if (!/^\d+$/.test(amount.trim()) || value < 1 || value > MAX_AMOUNT) {
        setStatus("error");
        setError(s.reportInvalidAmount);
        return;
      }
      amountValue = value;
    }
    if (donorName.trim().length > NAME_MAX || message.trim().length > MESSAGE_MAX) {
      setStatus("error");
      setError(s.reportTooLong);
      return;
    }

    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/sponsor-reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          method,
          reportedOn,
          amount: amountValue,
          donorName: donorName.trim(),
          message: message.trim(),
        }),
      });
      if (!res.ok) {
        setStatus("error");
        setError(s.reportError);
        return;
      }
      setStatus("sent");
      setMethod("");
      setAmount("");
      setDonorName("");
      setMessage("");
    } catch {
      setStatus("error");
      setError(s.reportError);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="sponsor-method" className={labelClass}>
            {s.reportMethod}
          </label>
          <select
            id="sponsor-method"
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            className={fieldClass + " mt-1"}
            required
          >
            <option value="">{s.reportMethodChoose}</option>
            {METHODS.map((item) => (
              <option key={item.id} value={item.id}>
                {s[item.key]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sponsor-date" className={labelClass}>
            {s.reportDate}
          </label>
          <input
            id="sponsor-date"
            type="date"
            value={reportedOn}
            max={todayLocal()}
            onChange={(event) => setReportedOn(event.target.value)}
            className={fieldClass + " mt-1"}
            required
          />
        </div>
        <div>
          <label htmlFor="sponsor-amount" className={labelClass}>
            {s.reportAmount}
          </label>
          <input
            id="sponsor-amount"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder={s.reportAmountPlaceholder}
            className={fieldClass + " tabular mt-1"}
          />
        </div>
        <div>
          <label htmlFor="sponsor-name" className={labelClass}>
            {s.reportName}
          </label>
          <input
            id="sponsor-name"
            type="text"
            autoComplete="name"
            maxLength={NAME_MAX}
            value={donorName}
            onChange={(event) => setDonorName(event.target.value)}
            placeholder={s.reportNamePlaceholder}
            aria-describedby="sponsor-name-hint"
            className={fieldClass + " mt-1"}
          />
        </div>
      </div>

      <div>
        <label htmlFor="sponsor-message" className={labelClass}>
          {s.reportMessage}
        </label>
        <input
          id="sponsor-message"
          type="text"
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={s.reportMessagePlaceholder}
          className={fieldClass + " mt-1"}
        />
      </div>

      <p id="sponsor-name-hint" className="text-[12px] leading-snug text-ink-soft">
        {s.reportNameHint}
      </p>
      <p className="text-[12px] leading-snug text-ink-soft">{s.reportPrivacy}</p>

      <button
        type="submit"
        disabled={status === "sending"}
        className="btn min-h-11 bg-ink px-4 text-[13px] text-white hover:bg-ink/90 disabled:opacity-60"
      >
        <Send className="h-4 w-4 text-red-300" aria-hidden="true" />
        {status === "sending" ? s.reportSending : s.reportSubmit}
      </button>

      <p
        role="status"
        aria-live="polite"
        className={
          "flex items-start gap-1.5 text-[12px] leading-snug " +
          (status === "error" ? "text-urgent" : "text-ink-soft")
        }
      >
        {status === "sent" && (
          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blood" aria-hidden="true" />
        )}
        {status === "sent" ? s.reportSent : error ?? ""}
      </p>
    </form>
  );
}
