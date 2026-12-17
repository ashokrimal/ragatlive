"use client";

import { useState } from "react";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        devLink?: string;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setMessage(data.error ?? "Could not send the sign-in link.");
        return;
      }
      if (data.devLink) {
        window.location.href = data.devLink;
        return;
      }
      setMessage("Check your email for the sign-in link.");
    } catch {
      setMessage("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-extrabold text-ink">Admin sign in</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Enter an admin email to receive a sign-in link.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label className="block text-sm font-semibold text-ink">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-line px-3 py-2"
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-blood px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          Send sign-in link
        </button>
      </form>
      {message && <p className="mt-4 text-sm text-ink-soft">{message}</p>}
    </main>
  );
}