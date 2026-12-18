"use client";

import { useMemo, useState } from "react";
import { Filter, X } from "lucide-react";
import { fill } from "@/shared/i18n";
import { useLang } from "./LanguageProvider";
import {
  extractAlertErrorTypes,
  filterAlertsByError,
  type AdminFailedAlertItem,
} from "@/server/admin-alerts-filter";

export function AdminAlertsTable({
  alerts,
  initialErrorFilter = "ALL",
}: {
  alerts: AdminFailedAlertItem[];
  initialErrorFilter?: string;
}) {
  const { t } = useLang();
  const errorTypes = useMemo(() => extractAlertErrorTypes(alerts), [alerts]);
  const validInitial =
    initialErrorFilter !== "ALL" &&
    errorTypes.some((option) => option.value === initialErrorFilter)
      ? initialErrorFilter
      : "ALL";

  const [selectedError, setSelectedError] = useState<string>(validInitial);

  const filtered = useMemo(
    () => filterAlertsByError(alerts, selectedError),
    [alerts, selectedError],
  );

  const isFiltered = selectedError !== "ALL";

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <label
            htmlFor="admin-alert-error-filter"
            className="flex shrink-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-soft"
          >
            <Filter className="h-3.5 w-3.5 text-blood" />
            {t.admin.filterByError}
          </label>
          <select
            id="admin-alert-error-filter"
            value={selectedError}
            onChange={(event) => setSelectedError(event.target.value)}
            disabled={alerts.length === 0}
            className="field h-10 max-w-md bg-white text-[13px] disabled:opacity-60"
          >
            <option value="ALL">
              {fill(t.admin.allErrorTypes, { n: alerts.length })}
            </option>
            {errorTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label} ({option.count})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p className="tabular text-xs font-medium text-ink-soft">
            {fill(t.admin.showingAlerts, {
              shown: filtered.length,
              total: alerts.length,
            })}
          </p>
          {isFiltered && (
            <button
              type="button"
              onClick={() => setSelectedError("ALL")}
              className="btn btn-outline min-h-8 px-2.5 py-1 text-xs"
            >
              <X className="h-3.5 w-3.5" />
              {t.admin.clear}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-soft">
              <th className="py-2 pr-3">{t.admin.request}</th>
              <th className="py-2 pr-3">{t.admin.status}</th>
              <th className="py-2 pr-3">{t.admin.error}</th>
              <th className="py-2 pr-3">{t.admin.delivery}</th>
              <th className="py-2 pr-3">{t.admin.when}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-ink-soft">
                  {alerts.length === 0
                    ? t.admin.noFailedAlerts
                    : t.admin.noFailedMatch}
                </td>
              </tr>
            )}
            {filtered.map((row, index) => (
              <tr
                key={`${row.requestId}-${row.createdAt}-${index}`}
                className="border-b border-line"
              >
                <td className="py-2 pr-3 font-mono text-ink">
                  {row.shortCode ?? row.requestId.slice(0, 8)}
                </td>
                <td className="py-2 pr-3 text-ink">
                  {row.requestStatus ?? "—"}
                </td>
                <td className="py-2 pr-3 text-blood">
                  {row.errorMessage ?? "—"}
                </td>
                <td className="py-2 pr-3 text-ink">
                  {row.deliveryStatus ?? "—"}
                </td>
                <td className="py-2 pr-3 text-ink-soft">{row.createdAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
