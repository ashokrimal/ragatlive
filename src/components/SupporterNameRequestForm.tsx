"use client";

import { useState } from "react";
import { Check, Send } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

const NAME_MAX = 60;
const REASON_MAX = 200;

const fieldClass =
  "h-11 w-full rounded-lg border border-line-strong bg-white px-3 text-[14px] text-ink outline-none placeholder:text-ink-soft focus:border-blood focus:ring-3 focus:ring-blood/15";
const labelClass =
  "block text-[11px] font-bold uppercase tracking-[0.1em] text-ink-soft";

/**
 * Short form on /support for a donor who wants their public supporter-wall
 * name changed or removed. The request goes to `/api/supporter-name-requests`
 * and stays PENDING until the owner acts on the wall.
 */
export function SupporterNameRequestForm() {
  const { t } = useLang();
  const s = t.support;

  const [name, setName] = useState("");
  const [newName, setNewName] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    const currentName = name.trim();
    const nextName = newName.trim();
    const why = reason.trim();

    if (!currentName) {
      setStatus("error");
      setError(s.nameRequestRequired);
      return;
    }
    if (
      currentName.length > NAME_MAX ||
      nextName.length > NAME_MAX ||
      why.length > REASON_MAX
    ) {
      setStatus("error");
      setError(s.nameRequestTooLong);
      return;
    }
    if (nextName && nextName === currentName) {
      setStatus("error");
      setError(s.nameRequestSame);
      return;
    }

    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/supporter-name-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: currentName,
          newName: nextName,
          reason: why,
        }),
      });
      if (!res.ok) {
        setStatus("error");
        setError(s.nameRequestError);
        return;
      }
      setStatus("sent");
      setName("");
      setNewName("");
      setReason("");
    } catch {
      setStatus("error");
      setError(s.nameRequestError);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="name-request-current" className={labelClass}>
            {s.nameRequestCurrentLabel}
          </label>
          <input
            id="name-request-current"
            type="text"
            autoComplete="off"
            maxLength={NAME_MAX}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={s.nameRequestCurrentPlaceholder}
            className={fieldClass + " mt-1"}
            required
          />
        </div>
        <div>
          <label htmlFor="name-request-new" className={labelClass}>
            {s.nameRequestNewLabel}
          </label>
          <input
            id="name-request-new"
            type="text"
            autoComplete="off"
            maxLength={NAME_MAX}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={s.nameRequestNewPlaceholder}
            aria-describedby="name-request-new-hint"
            className={fieldClass + " mt-1"}
          />
        </div>
      </div>

      <div>
        <label htmlFor="name-request-reason" className={labelClass}>
          {s.nameRequestReasonLabel}
        </label>
        <input
          id="name-request-reason"
          type="text"
          autoComplete="off"
          maxLength={REASON_MAX}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={s.nameRequestReasonPlaceholder}
          className={fieldClass + " mt-1"}
        />
      </div>

      <p id="name-request-new-hint" className="text-[12px] leading-snug text-ink-soft">
        {s.nameRequestNewHint}
      </p>
      <p className="text-[12px] leading-snug text-ink-soft">{s.nameRequestPrivacy}</p>

      <button
        type="submit"
        disabled={status === "sending"}
        className="btn min-h-11 bg-ink px-4 text-[13px] text-white hover:bg-ink/90 disabled:opacity-60"
      >
        <Send className="h-4 w-4 text-red-300" aria-hidden="true" />
        {status === "sending" ? s.nameRequestSending : s.nameRequestSubmit}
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
        {status === "sent" ? s.nameRequestSent : error ?? ""}
      </p>
    </form>
  );
}
