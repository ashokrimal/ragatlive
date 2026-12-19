"use client";

import { useState } from "react";

import { useLang } from "@/components/LanguageProvider";

export function AdminLoginForm() {
  const { t } = useLang();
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
        setMessage(data.error ?? t.adminAuth.sendError);
        return;
      }
      if (data.devLink) {
        window.location.href = data.devLink;
        return;
      }
      setMessage(t.adminAuth.checkEmail);
    } catch {
      setMessage(t.adminAuth.networkError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl font-extrabold text-ink">{t.adminAuth.title}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {t.adminAuth.description}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label className="block text-sm font-semibold text-ink">
          {t.adminAuth.email}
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
          {t.adminAuth.submit}
        </button>
      </form>
      {message && (
        <p role="status" className="mt-4 text-sm text-ink-soft">
          {message}
        </p>
      )}
    </main>
  );
}
