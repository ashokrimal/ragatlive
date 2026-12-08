import { notFound } from "next/navigation";
import { listVerifiedHospitals } from "@/server/db";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default async function AdminHospitalsPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  const secret =
    process.env.REPORTS_SECRET?.trim() || process.env.CRON_SECRET?.trim();
  if (!secret || token !== secret) notFound();

  const hospitals = await listVerifiedHospitals();

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-ink">Verified hospitals</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Hospitals on this list get a verification badge on their blood requests
        and are ranked first on the live board.
      </p>

      <form
        method="POST"
        action={`/api/admin/hospitals?token=${encodeURIComponent(secret)}`}
        className="mt-6 flex flex-col gap-3 sm:flex-row"
      >
        <input
          name="name"
          placeholder="Hospital name"
          className="flex-1 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
        />
        <input
          name="district"
          placeholder="District"
          className="flex-1 rounded-lg border border-ink/10 px-3 py-2 text-sm"
          required
        />
        <button
          type="submit"
          className="rounded-lg bg-blood px-4 py-2 text-sm font-semibold text-white"
        >
          Add
        </button>
      </form>

      <p className="mt-2 text-xs text-ink-soft">
        Note: the form above posts JSON; use the API directly with{" "}
        <code>POST /api/admin/hospitals</code> and a Bearer token if the form
        does not submit.
      </p>

      <ul className="mt-6 space-y-2">
        {hospitals.length === 0 && (
          <li className="text-sm text-ink-soft">No verified hospitals yet.</li>
        )}
        {hospitals.map((h) => (
          <li
            key={h.id}
            className="flex items-center justify-between rounded-lg border border-ink/10 px-3 py-2 text-sm"
          >
            <span>
              <strong>{h.name}</strong> — {h.district}
            </span>
            <a
              href={`/api/admin/hospitals?id=${h.id}&token=${encodeURIComponent(
                secret,
              )}`}
              className="text-xs text-blood"
            >
              Remove via DELETE
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}