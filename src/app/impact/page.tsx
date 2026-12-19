import { getServerDict } from "@/shared/i18n/server";
import { pageMetadata } from "@/shared/seo";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getAlertDeliverySummary,
  getAnalyticsSummary,
  getImpactBreakdowns,
} from "@/server/db";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Impact",
  description: "Aggregate blood coordination results for RagatLive.",
  path: "/impact",
});

const SMALL_COUNT = 5;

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

export default async function ImpactPage() {
  const t = await getServerDict();
  const [summary, impact, alerts] = await Promise.all([
    getAnalyticsSummary(),
    getImpactBreakdowns(),
    getAlertDeliverySummary().catch(() => null),
  ]);

  const publicUrgency = impact.byUrgency.filter(
    (row) => row.requests >= SMALL_COUNT,
  );
  const publicDistrict = impact.byDistrict.filter(
    (row) => row.requests >= SMALL_COUNT,
  );
  const suppressed =
    impact.byUrgency.length !== publicUrgency.length ||
    impact.byDistrict.length !== publicDistrict.length;

  return (
    <div className="min-h-screen hinge-aware">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 py-9 sm:px-6 sm:py-12">
        <p className="text-xs font-semibold uppercase tracking-wide text-blood">
          RagatLive
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-ink">
          {t.admin.impactPublicTitle ?? "RagatLive impact"}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          {t.admin.impactPublicLead ??
            "Aggregate results only. No request codes, phone numbers, or names are shown."}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.requestsCreated}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {summary.requests.total}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.fulfilled}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {percent(summary.requests.fulfilled, summary.requests.total)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.medianTimeToFirstOffer}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {formatMinutes(summary.responseTime.medianMinutesToFirstOffer)}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.p90TimeToFirstOffer ?? "P90"}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {formatMinutes(summary.responseTime.p90MinutesToFirstOffer)}
            </p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.requestsWithOffer}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {summary.responseTime.requestsWithOffer}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.offersPerRequest ?? "Offers/request"}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {summary.offers.perRequest === null ? "—" : summary.offers.perRequest}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.failedAlerts ?? "Failed alerts"}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {alerts?.failed ?? 0}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs font-medium text-ink-soft">
              {t.admin.firstOfferWithin30}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular text-ink">
              {summary.responseTime.within30MinutesPercent === null
                ? "—"
                : `${summary.responseTime.within30MinutesPercent}%`}
            </p>
          </div>
        </div>

        {suppressed && (
          <p className="mt-4 text-xs text-ink-soft">
            {t.admin.smallCountsSuppressed ?? "Small groups are not shown."}
          </p>
        )}

        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          <section className="card p-4">
            <h2 className="text-sm font-bold text-ink">
              {t.admin.impactByUrgency ?? "By urgency"}
            </h2>
            {publicUrgency.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                {t.admin.impactNoData ?? "No request data yet."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {publicUrgency.map((row) => (
                  <li key={row.name} className="flex items-center justify-between gap-3">
                    <span className="font-medium text-ink">{row.name}</span>
                    <span className="font-mono tabular text-ink-soft">
                      median {formatMinutes(row.medianMinutesToFirstOffer)} · p90{" "}
                      {formatMinutes(row.p90MinutesToFirstOffer)} ·{" "}
                      {percent(row.fulfilled, row.requests)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card p-4">
            <h2 className="text-sm font-bold text-ink">
              {t.admin.impactByDistrict ?? "By district"}
            </h2>
            {publicDistrict.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">
                {t.admin.impactNoData ?? "No request data yet."}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {publicDistrict.map((row) => (
                  <li key={row.name} className="flex items-center justify-between gap-3">
                    <span className="font-medium text-ink">{row.name}</span>
                    <span className="font-mono tabular text-ink-soft">
                      median {formatMinutes(row.medianMinutesToFirstOffer)} · p90{" "}
                      {formatMinutes(row.p90MinutesToFirstOffer)} ·{" "}
                      {percent(row.fulfilled, row.requests)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
