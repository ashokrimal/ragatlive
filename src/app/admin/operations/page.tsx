import { redirect } from "next/navigation";

import { getAdminSession } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { fill } from "@/shared/i18n";
import {
  countDonorResponses,
  getRequestAlertDelivery,
  listFailedDonorAlerts,
  listMatchingBloodBankStock,
  listRequests,
} from "@/server/db";
import { CopyShareLink } from "@/components/CopyShareLink";
import {
  fulfillRequestAction,
  escalateRequestAction,
} from "./actions";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    district?: string;
    urgency?: string;
    error?: string;
  }>;
};

export default async function AdminOperationsPage({ searchParams }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const { district, urgency, error } = await searchParams;

  const allActive = await listRequests({ status: "ACTIVE", limit: 100, offset: 0 }).catch(
    () => ({ requests: [], total: 0 }),
  );
  const districts = Array.from(
    new Set(allActive.requests.map((r) => r.district).filter(Boolean)),
  ).sort();

  const filtered = await listRequests({
    status: "ACTIVE",
    district: district || undefined,
    urgency: (urgency || undefined) as "CRITICAL" | "URGENT" | "NORMAL" | undefined,
    limit: 100,
    offset: 0,
  }).catch(() => ({ requests: [], total: 0 }));

  const rows = [...filtered.requests].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const failedAlerts = await listFailedDonorAlerts(200).catch(() => []);
  const lastErrorByRequest = new Map(
    failedAlerts.map((item) => [
      item.requestId,
      item.deliveryError ?? item.error ?? item.lastRetryError ?? null,
    ]),
  );

  const enriched = await Promise.all(
    rows.map(async (request) => {
      const [offers, delivery, bankMatches] = await Promise.all([
        countDonorResponses(request.id).catch(() => 0),
        getRequestAlertDelivery(request.id).catch(() => null),
        listMatchingBloodBankStock({
          district: request.district,
          bloodGroup: request.bloodGroup,
        }).catch(() => []),
      ]);
      return {
        request,
        offers,
        delivery,
        bankMatches,
        lastError: lastErrorByRequest.get(request.id) ?? delivery?.lastFailure?.error ?? null,
      };
    }),
  );

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8">
      <meta httpEquiv="refresh" content="30" />
      <h1 className="text-2xl font-extrabold text-ink">
        {t.admin.operationsTitle}
      </h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.operationsLead}</p>

      {error === "bank_fulfill" && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-blood/25 bg-blush px-4 py-3 text-sm font-medium text-blood-dark"
        >
          {t.admin.bloodBankFulfillFailed}
        </p>
      )}

      <form method="get" className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">
            {t.admin.operationsFilterDistrict}
          </span>
          <select
            name="district"
            defaultValue={district ?? ""}
            className="min-h-11 rounded border border-line px-2"
          >
            <option value="">{t.admin.operationsAllDistricts}</option>
            {districts.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-soft">
            {t.admin.operationsFilterUrgency}
          </span>
          <select
            name="urgency"
            defaultValue={urgency ?? ""}
            className="min-h-11 rounded border border-line px-2"
          >
            <option value="">{t.admin.operationsAllUrgencies}</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="URGENT">URGENT</option>
            <option value="NORMAL">NORMAL</option>
          </select>
        </label>
        <button type="submit" className="btn btn-outline min-h-11 px-4">
          {t.admin.operationsApply}
        </button>
      </form>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase text-ink-soft">
              <th className="py-2 pr-3">{t.admin.operationsShortCode}</th>
              <th className="py-2 pr-3">{t.admin.operationsBloodGroup}</th>
              <th className="py-2 pr-3">{t.admin.operationsDistrict}</th>
              <th className="py-2 pr-3">{t.admin.operationsHospital}</th>
              <th className="py-2 pr-3">{t.admin.operationsAge}</th>
              <th className="py-2 pr-3">{t.admin.operationsOffers}</th>
              <th className="py-2 pr-3">{t.admin.operationsAlerts}</th>
              <th className="py-2 pr-3">{t.admin.operationsLastError}</th>
              <th className="py-2 pr-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {enriched.length === 0 && (
              <tr>
                <td colSpan={9} className="py-6 text-center text-ink-soft">
                  {t.admin.operationsNoActive}
                </td>
              </tr>
            )}
            {enriched.map(({ request, offers, delivery, bankMatches, lastError }) => {
              const ageMinutes = Math.max(
                0,
                Math.round(
                  (Date.now() - new Date(request.createdAt).getTime()) / 60000,
                ),
              );
              const phone = request.contactPhone;
              const waPhone = phone.replace(/[^\d]/g, "");
              return (
                <tr key={request.id} className="border-b border-line align-top">
                  <td className="py-2 pr-3 font-mono text-ink">
                    {request.shortCode}
                  </td>
                  <td className="py-2 pr-3 text-ink">{request.bloodGroup}</td>
                  <td className="py-2 pr-3 text-ink">{request.district}</td>
                  <td className="py-2 pr-3 text-ink">{request.hospitalName}</td>
                  <td className="py-2 pr-3 text-ink-soft">
                    {fill(t.admin.minutesShort ?? "{n} min", { n: ageMinutes })}
                  </td>
                  <td className="py-2 pr-3 text-ink">{offers}</td>
                  <td className="py-2 pr-3 text-ink-soft">
                    {delivery
                      ? `${delivery.sent + delivery.delivered + delivery.read}/${delivery.tracked}`
                      : "0/0"}
                    {delivery && delivery.failed > 0
                      ? ` (${delivery.failed} failed)`
                      : ""}
                  </td>
                  <td className="max-w-xs break-words py-2 pr-3 text-blood">
                    {lastError ?? "—"}
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`tel:${phone}`}
                        className="btn btn-outline min-h-11 px-3 text-[12px]"
                      >
                        {t.admin.operationsCall}
                      </a>
                      {waPhone && (
                        <a
                          href={`https://wa.me/${waPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline min-h-11 px-3 text-[12px]"
                        >
                          {t.admin.operationsWhatsApp}
                        </a>
                      )}
                      <CopyShareLink
                        code={request.shortCode}
                        label={t.admin.operationsShare}
                      />
                      <form action={fulfillRequestAction} className="flex flex-wrap items-end gap-1">
                        <input type="hidden" name="code" value={request.shortCode} />
                        {bankMatches.length > 0 && (
                          <label className="text-[11px] text-ink-soft">
                            {t.admin.operationsFulfillBank}
                            <select
                              name="bankStock"
                              className="mt-1 block min-h-11 rounded border border-line px-2 py-1 text-[12px]"
                            >
                              <option value="">{t.admin.operationsFulfillBankNone}</option>
                              {bankMatches.map((match) => (
                                <option
                                  key={`${match.bankId}:${match.bloodGroup}`}
                                  value={`${match.bankId}:${match.bloodGroup}`}
                                >
                                  {match.bankName} · {match.bloodGroup} · {match.unitsAvailable} {t.common.units}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {bankMatches.length > 0 && (
                          <label className="text-[11px] text-ink-soft">
                            {t.admin.bloodBankFulfillUnits}
                            <input
                              name="unitsUsed"
                              type="number"
                              min={1}
                              max={request.unitsNeeded}
                              required
                              defaultValue={request.unitsNeeded}
                              className="mt-1 block min-h-11 w-20 rounded border border-line px-2 py-1 text-[12px]"
                            />
                          </label>
                        )}
                        <button
                          type="submit"
                          className="btn btn-outline min-h-11 px-3 text-[12px]"
                        >
                          {t.admin.operationsFulfill}
                        </button>
                      </form>
                      <form action={escalateRequestAction}>
                        <input type="hidden" name="id" value={request.id} />
                        <button
                          type="submit"
                          className="btn btn-outline min-h-11 px-3 text-[12px]"
                        >
                          {t.admin.operationsEscalate}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
