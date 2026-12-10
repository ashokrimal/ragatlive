import type { Metadata } from "next";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "You are offline",
  description: "Reconnect to see live blood requests.",
  robots: { index: false },
};

/**
 * Shown by the service worker when a navigation fails offline. Live requests
 * are never cached, so this page only explains the state — it never pretends
 * to show current data.
 */
export default function OfflinePage() {
  return (
    <main id="main-content" tabIndex={-1} className="grid min-h-screen place-items-center bg-paper px-4 py-16 hinge-aware">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-7 text-center shadow-sm">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-blood-soft text-blood">
          <WifiOff className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink">
          You&apos;re offline
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Live blood requests are always fetched fresh, so they can&apos;t be shown
          without a connection.
        </p>
        <p className="nepali mt-3 text-xs text-ink-soft">
          इन्टरनेट जोडेर फेरि प्रयास गर्नुहोस्।
        </p>
        <Link
          href="/"
          className="btn btn-blood mt-6 min-h-11 w-full justify-center"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </Link>
      </div>
    </main>
  );
}
