"use client";

import { useState } from "react";
import { CheckCircle2, Flag, TriangleAlert } from "lucide-react";

const REASONS = [
  { value: "FAKE_REQUEST", label: "This request looks fake" },
  { value: "WRONG_NUMBER", label: "The phone number is wrong" },
  { value: "DUPLICATE", label: "It is a duplicate of another request" },
  { value: "HARASSMENT", label: "Abusive or harassing content" },
  { value: "OTHER", label: "Something else" },
];

/**
 * Let anyone flag a live request. Reporting needs no account; a number can only
 * report the same request once, and three different reporters close it.
 */
export function AbuseReport({ shortCode }: { shortCode: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("FAKE_REQUEST");
  const [details, setDetails] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSending();
    setError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shortCode,
          reason,
          details,
          contactPhone,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not send the report.");
        setState("idle");
        return;
      }
      setMessage(data.message ?? "Thank you — the report is recorded.");
      setState("done");
      setOpen(false);
    } catch {
      setError("Network error — please try again.");
      setState("idle");
    }
  }

  function setSending() {
    setState("sending");
  }

  if (state === "done") {
    return (
      <div className="card p-5">
        <p className="flex items-center gap-2 text-[12px] font-bold text-ink">
          <CheckCircle2 className="h-4 w-4 text-safe" /> Report received
        </p>
        <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
          {message}
        </p>
      </div>
    );
  }

  return (
    <div className="card p-5">
      {!open ? (
        <>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Seen something wrong?
          </p>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">
            Flag a fake number or a request that is not real. Donors should never
            be sent to a number that does not answer.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="btn btn-outline mt-3 min-h-10 w-full text-[12px]"
          >
            <Flag className="h-3.5 w-3.5 text-blood" /> Report this request
          </button>
        </>
      ) : (
        <form onSubmit={submit}>
          <p className="flex items-center gap-2 text-[12px] font-bold text-ink">
            <TriangleAlert className="h-4 w-4 text-blood" /> Report{" "}
            {shortCode}
          </p>
          <label
            htmlFor="report-reason"
            className="mt-2.5 block text-[10px] font-bold uppercase tracking-wide text-slate-400"
          >
            Reason
          </label>
          <select
            id="report-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="field mt-1 h-10 text-[12px]"
          >
            {REASONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <label
            htmlFor="report-details"
            className="mt-2.5 block text-[10px] font-bold uppercase tracking-wide text-slate-400"
          >
            Details (optional)
          </label>
          <textarea
            id="report-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="What did you see or hear?"
            className="field mt-1 text-[12px]"
          />

          <label
            htmlFor="report-phone"
            className="mt-2.5 block text-[10px] font-bold uppercase tracking-wide text-slate-400"
          >
            Your number (optional, so we can follow up)
          </label>
          <input
            id="report-phone"
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            inputMode="tel"
            autoComplete="tel"
            placeholder="98XXXXXXXX"
            className="field mt-1 h-10 text-[12px]"
          />

          {error && (
            <p className="mt-2 flex items-start gap-1 text-[11px] font-medium text-red-600">
              <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" /> {error}
            </p>
          )}

          <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
            Your number is never shown. Three different people reporting the same
            request closes it automatically.
          </p>

          <div className="mt-2.5 flex gap-2">
            <button
              type="submit"
              disabled={state === "sending"}
              className="btn btn-blood min-h-10 flex-1 text-[12px] disabled:opacity-50"
            >
              {state === "sending" ? "Sending…" : "Send report"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              className="btn btn-outline min-h-10 px-3 text-[12px]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
