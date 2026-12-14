"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";

/**
 * One-time phone proof for the request page.
 *
 * The offer form sends only a name. The API accepts that only when the device
 * is claimed, so this card proves the number with an SMS code and claims the
 * device. After that the same offer form carries a verified donor identity.
 */
export function DonorVerify() {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/verify/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not send the code.");
        return;
      }
      setOtpSent(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function claim(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/donors/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not verify this device.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p className="mx-auto mt-4 flex max-w-4xl items-center gap-2 px-4 text-[13px] font-medium text-safe sm:px-6">
        <CheckCircle2 className="h-4 w-4 shrink-0" />
        This device is verified. The offer form below now accepts your offer.
      </p>
    );
  }

  return (
    <div className="mx-auto mt-4 max-w-4xl px-4 sm:px-6">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-1.5 text-[12px] font-semibold text-ink-soft underline-offset-2 hover:text-ink hover:underline"
        >
          <ShieldCheck className="h-4 w-4" />
          Donor? Verify this device to offer
        </button>
      ) : (
        <form
          onSubmit={otpSent ? claim : sendCode}
          className="rounded-xl border border-line bg-white p-4"
        >
          <p className="text-[12px] font-bold text-ink">
            Verify your number once on this device.
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">
            We send a 6-digit code. After this, the offer button on this page
            works without typing the number again. New here?{" "}
            <Link href="/donor" className="font-semibold underline">
              Register at /donor
            </Link>{" "}
            first.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile number"
              className="w-40 rounded-lg border border-line px-3 py-2 text-[13px]"
              required
            />
            {otpSent && (
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                className="w-32 rounded-lg border border-line px-3 py-2 text-[13px]"
                required
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="btn btn-outline min-h-11 px-4 text-[13px]"
            >
              {busy ? "Working..." : otpSent ? "Verify" : "Send code"}
            </button>
          </div>
          {error && (
            <p className="mt-2 text-[11px] font-medium text-blood">{error}</p>
          )}
        </form>
      )}
    </div>
  );
}
