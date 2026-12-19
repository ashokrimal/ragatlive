import Link from "next/link";
import { getAdminSession } from "@/server/auth/admin";
import { fill } from "@/shared/i18n";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { getActiveCountryPack } from "@/data/countries";
const COUNTRY = getActiveCountryPack();
const DISTRICTS = COUNTRY.districts;
import {
  getAlertDeliverySummary,
  getAnalyticsSummary,
  getImpactBreakdowns,
  type ImpactBreakdown,
} from "@/server/db";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getServerDict();
  return {
    title: t.admin.impactTitle,
    robots: { index: false, follow: false },
  };
}

type PageProps = {
  searchParams: Promise<{ from?: string; to?: string; district?: string }>;
};

function validDay(value: string | undefined): string | undefined {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return "—";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

function percent(part: number, total: number): string {
  if (total === 0) return "—";
  return `${Math.round((part / total) * 100)}%`;
}

function Kpi({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note?: string;
}) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
        {value}
      </p>
      {note && <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{note}</p>}
    </div>
  );
}

function BreakdownTable({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: ImpactBreakdown[];
  empty: string;
}) {
  return (
    <section className="card p-4">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-ink-soft">
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Requests</th>
                <th className="py-2 pr-3 font-medium">Fulfilled</th>
                <th className="py-2 pr-3 font-medium">Median</th>
                <th className="py-2 pr-3 font-medium">P90</th>
                <th className="py-2 pr-3 font-medium">Offers/req</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name} className="border-b border-line/60">
                  <td className="py-2 pr-3 font-medium text-ink">{row.name}</td>
                  <td className="py-2 pr-3 font-mono tabular">{row.requests}</td>
                  <td className="py-2 pr-3 font-mono tabular">
                    {percent(row.fulfilled, row.requests)}
                  </td>
                  <td className="py-2 pr-3 font-mono tabular">
                    {formatMinutes(row.medianMinutesToFirstOffer)}
                  </td>
                  <td className="py-2 pr-3 font-mono tabular">
                    {formatMinutes(row.p90MinutesToFirstOffer)}
                  </td>
                  <td className="py-2 pr-3 font-mono tabular">
                    {row.offersPerRequest === null ? "—" : row.offersPerRequest}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default async function AdminImpactPage({ searchParams }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const params = await searchParams;
  const filter = {
    from: validDay(params.from),
    to: validDay(params.to),
    district: DISTRICTS.some((d) => d.name === params.district)
      ? params.district
      : undefined,
  };

  const [summary, impact, alerts] = await Promise.all([
    getAnalyticsSummary(filter),
    getImpactBreakdowns(filter),
    getAlertDeliverySummary().catch(() => null),
  ]);

  const t = await getServerDict();

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-blood">
        {t.admin.eyebrow}
      </p>
      <h1 className="mt-1 text-2xl font-extrabold text-ink">
        {t.admin.impactTitle}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft">
        {t.admin.impactLead}
      </p>

      <form className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-3">
        <label className="text-xs font-medium text-ink-soft">
          {t.admin.filtersFrom}
          <input
            type="date"
            name="from"
            defaultValue={filter.from}
            className="mt-1 block h-9 rounded-lg border border-line-strong px-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs font-medium text-ink-soft">
          {t.admin.filtersTo}
          <input
            type="date"
            name="to"
            defaultValue={filter.to}
            className="mt-1 block h-9 rounded-lg border border-line-strong px-2 text-sm text-ink"
          />
        </label>
        <label className="text-xs font-medium text-ink-soft">
          {t.admin.district}
          <select
            name="district"
            defaultValue={filter.district ?? ""}
            className="mt-1 block h-9 rounded-lg border border-line-strong bg-white px-2 text-sm text-ink"
          >
            <option value="">{t.admin.allDistricts}</option>
            {DISTRICTS.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-blood h-9 px-4 text-xs">
          {t.admin.applyFilters}
        </button>
        <Link
          href="/admin/impact"
          className="inline-flex h-9 items-center text-xs font-semibold text-ink-soft underline"
        >
          {t.admin.clear}
        </Link>
      </form>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label={t.admin.requestsCreated} value={summary.requests.total} />
        <Kpi
          label={t.admin.fulfilled}
          value={summary.requests.fulfilled}
          note={percent(summary.requests.fulfilled, summary.requests.total)}
        />
        <Kpi
          label={t.admin.requestsWithOffer}
          value={summary.responseTime.requestsWithOffer}
        />
        <Kpi
          label={t.admin.medianTimeToFirstOffer}
          value={formatMinutes(summary.responseTime.medianMinutesToFirstOffer)}
        />
        <Kpi
          label={t.admin.p90TimeToFirstOffer ?? "P90"}
          value={formatMinutes(summary.responseTime.p90MinutesToFirstOffer)}
        />
        <Kpi
          label={t.admin.offersPerRequest ?? "Offers/request"}
          value={
            summary.offers.perRequest === null ? "—" : summary.offers.perRequest
          }
          note={`${summary.offers.total} total`}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi
          label={t.admin.firstOfferWithin30}
          value={
            summary.responseTime.within30MinutesPercent === null
              ? "—"
              : `${summary.responseTime.within30MinutesPercent}%`
          }
        />
        <Kpi
          label={t.admin.fulfilledShare ?? "Fulfilled share"}
          value={percent(summary.requests.fulfilled, summary.requests.total)}
        />
        <Kpi
          label={t.admin.failedAlerts ?? "Failed alerts"}
          value={alerts?.failed ?? 0}
        />
        <Kpi
          label={t.admin.averageTimeToFirstOffer}
          value={formatMinutes(summary.responseTime.averageMinutesToFirstOffer)}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <BreakdownTable
          title={t.admin.impactByUrgency ?? "By urgency"}
          rows={impact.byUrgency}
          empty={t.admin.impactNoData ?? "No request data yet."}
        />
        <BreakdownTable
          title={t.admin.impactByDistrict ?? "By district"}
          rows={impact.byDistrict}
          empty={t.admin.impactNoData ?? "No request data yet."}
        />
      </div>
    </main>
  );
}
