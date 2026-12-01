"use client";

import { useEffect, useState } from "react";

export function RequestVerificationWait({ code }: { code: string }) {
  const [checking, setChecking] = useState(true);
  const [connectionIssue, setConnectionIssue] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;

    const check = async () => {
      try {
        const response = await fetch(`/api/requests/${encodeURIComponent(code)}`, {
          cache: "no-store",
        });
        if (response.ok) {
          window.location.replace(`/r/${encodeURIComponent(code)}`);
          return;
        }
        if (active) {
          setChecking(true);
          setConnectionIssue(false);
        }
      } catch {
        if (active) {
          setChecking(false);
          setConnectionIssue(true);
        }
      }
    };

    void check();
    timer = setInterval(() => void check(), 5000);

    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, [code]);

  return (
    <p className="mt-4 text-center text-xs text-slate-500" aria-live="polite">
      {connectionIssue
        ? "Connection interrupted. We'll keep checking for verification."
        : checking
          ? "Waiting for WhatsApp confirmation… this page will update automatically."
          : "Checking verification status…"}
    </p>
  );
}
