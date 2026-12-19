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
  getAnalyticsBreakdowns,
  getAnalyticsSummary,
  getDonorRegistrationTrend,
  getFulfilledTrend,
  type AnalyticsBreakdown,
  type DonorTrendPoint,
  type FulfilledTrendPoint,
} from "@/server/db";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getServerDict();
  return {
    title: t.admin.analyticsTitle,
    robots: { index: false, follow: false },
  };
}

type PageProps = {
  searchParams: Promise<{
    from?: string;
    to?: string;
    district?: string;
  }>;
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
  tone = "text-ink",
}: {
  label: string;
  value: string | number;
  note?: string;
  tone?: string;
}) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold tabular ${tone}`}>
        {value}
      </p>
      {note && <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{note}</p>}
    </div>
  );
}

function BarList({
  title,
  items,
  empty,
}: {
  title: string;
  items: AnalyticsBreakdown[];
  empty: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="card p-4">
      <h2 className="text-sm font-bold text-ink">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li key={item.name}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium text-ink">{item.name}</span>
                <span className="font-mono tabular text-ink-soft">{item.count}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-paper">
                <div
                  className="h-full rounded-full bg-blood"
                  style={{ width: `${Math.max(4, (item.count / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TrendBars({
  title,
  data,
  color,
  unit,
}: {
  title: string;
  data: Array<FulfilledTrendPoint | DonorTrendPoint>;
  color: string;
  unit: string;
}) {
  const max = Math.max(1, ...data.map((point) => point.count));
  const total = data.reduce((sum, point) => sum + point.count, 0);
  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        <p className="whitespace-nowrap font-mono text-xs font-semibold tabular text-ink-soft">
          {total} {unit}
        </p>
      </div>
      <div
        role="img"
        aria-label={`${title}: ${total} ${unit} in the last 30 days`}
        className="mt-4 flex h-28 items-end gap-0.5"
      >
        {data.map((point) => (
          <div
            key={point.date}
            title={`${point.date}: ${point.count}`}
            className="min-h-1 flex-1 rounded-t-sm"
            style={{
              height: `${Math.max(3, (point.count / max) * 100)}%`,
              backgroundColor: color,
            }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-ink-soft">
        <span>{data[0]?.date.slice(5) ?? ""}</span>
        <span>{data.at(-1)?.date.slice(5) ?? ""}</span>
      </div>
    </section>
  );
}

export default async function AdminAnalyticsPage({ searchParams }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();

  const { from, to, district } = await searchParams;

  const filter = {
    from: validDay(from),
    to: validDay(to),
    district: DISTRICTS.some((d) => d.name === district) ? district : undefined,
  };
  const exportParams = new URLSearchParams();
  if (filter.from) exportParams.set("from", filter.from);
  if (filter.to) exportParams.set("to", filter.to);
  if (filter.district) exportParams.set("district", filter.district);

  const [summary, breakdowns, fulfilledTrend, donorTrend, alerts] =
    await Promise.all([
      getAnalyticsSummary(filter),
      getAnalyticsBreakdowns(filter),
      getFulfilledTrend(30, filter),
      getDonorRegistrationTrend(30, filter),
      getAlertDeliverySummary().catch(() => null),
    ]);

  const alertSuccess =
    alerts && alerts.tracked > 0
      ? percent(alerts.delivered + alerts.read, alerts.tracked)
      : "—";

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-4 py-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-blood">
        {t.admin.eyebrow}
      </p>
      <h1 className="mt-1 text-2xl font-extrabold text-ink">{t.admin.analyticsTitle}</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft">
        {t.admin.analyticsLead}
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
          href="/admin/analytics"
          className="inline-flex h-9 items-center text-xs font-semibold text-ink-soft underline"
        >
          {t.admin.clear}
        </Link>
        <Link
          href={`/admin/analytics/export?${exportParams.toString()}`}
          className="inline-flex h-9 items-center text-xs font-semibold text-blood underline"
        >
          {t.admin.exportCsv}
        </Link>
      </form>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Kpi label={t.admin.requestsCreated} value={summary.requests.total} />
        <Kpi
          label={t.admin.fulfilled}
          value={summary.requests.fulfilled}
          tone="text-safe"
          note={percent(summary.requests.fulfilled, summary.requests.total)}
        />
        <Kpi label={t.admin.activeNow} value={summary.requests.active} tone="text-blood" />
        <Kpi label={t.admin.donorsRegistered} value={summary.donors.total} />
        <Kpi
          label={t.admin.donationsReported}
          value={summary.donors.donations}
          tone="text-safe"
          note={t.admin.donationsNote}
        />
        <Kpi
          label={t.admin.averageTimeToFulfill}
          value={formatMinutes(summary.averageFulfillmentMinutes)}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi
          label={t.admin.requestsWithOffer}
          value={summary.responseTime.requestsWithOffer}
        />
        <Kpi
          label={t.admin.medianTimeToFirstOffer}
          value={formatMinutes(summary.responseTime.medianMinutesToFirstOffer)}
        />
        <Kpi
          label={t.admin.averageTimeToFirstOffer}
          value={formatMinutes(summary.responseTime.averageMinutesToFirstOffer)}
        />
        <Kpi
          label={t.admin.firstOfferWithin30}
          value={
            summary.responseTime.within30MinutesPercent === null
              ? "—"
              : `${summary.responseTime.within30MinutesPercent}%`
          }
          note={fill(t.admin.firstOfferNote, {
            within: summary.responseTime.within30Minutes,
            total: summary.responseTime.requestsWithOffer,
          })}
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <TrendBars
          title={t.admin.fulfilledTrend}
          data={fulfilledTrend}
          color="#186a42"
          unit={t.admin.unitFulfilled}
        />
        <TrendBars
          title={t.admin.donorTrend}
          data={donorTrend}
          color="#9a5504"
          unit={t.admin.unitRegistered}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <BarList
          title={t.admin.topDistricts}
          items={breakdowns.byDistrict}
          empty={t.admin.noDistricts}
        />
        <BarList
          title={t.admin.bloodGroups}
          items={breakdowns.byBloodGroup}
          empty={t.admin.noBloodGroups}
        />
        <BarList
          title={t.admin.urgency}
          items={breakdowns.byUrgency}
          empty={t.admin.noUrgency}
        />
      </div>

      <section className="mt-3 card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-ink">{t.admin.alertDelivery}</h2>
          <p className="text-xs text-ink-soft">
            {t.admin.successLabel} <span className="font-mono font-semibold text-safe">{alertSuccess}</span>
          </p>
        </div>
        {alerts ? (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[
              [t.admin.tracked, alerts.tracked],
              [t.admin.sent, alerts.sent],
              [t.admin.delivered, alerts.delivered],
              [t.admin.read, alerts.read],
              [t.admin.failed, alerts.failed],
              [t.admin.pending, alerts.pending],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg bg-paper px-2.5 py-2">
                <p className="text-[10px] uppercase tracking-wide text-ink-soft">
                  {label}
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular text-ink">
                  {value}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">{t.admin.alertUnavailable}</p>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">
          {t.admin.alertNote}
        </p>
      </section>

      <p className="mt-6 text-xs text-ink-soft">
        {fill(t.admin.adminFooter, {
          expired: summary.requests.expired,
          cancelled: summary.requests.cancelled,
          available: summary.donors.available,
        })}
      </p>
    </main>
  );
}
