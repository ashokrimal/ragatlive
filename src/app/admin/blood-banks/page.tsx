import { getAdminSession, recordAdminAction } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  listApprovedBloodBanks,
  listBloodBankStock,
  listRequestsAwaitingFulfilledBank,
  recordRequestFulfilledBank,
  upsertBloodBankStock,
} from "@/server/db";
import { COMPATIBLE_DONORS } from "@/shared/blood-logic";
import { BLOOD_GROUPS, type BloodGroup } from "@/shared/types";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function AdminBloodBanksPage({ searchParams }: PageProps) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const { error } = await searchParams;
  const t = await getServerDict();
  const [banks, stock, awaiting] = await Promise.all([
    listApprovedBloodBanks(),
    listBloodBankStock(),
    listRequestsAwaitingFulfilledBank(50),
  ]);
  const bankById = new Map(banks.map((bank) => [bank.id, bank]));

  async function updateStock(formData: FormData) {
    "use server";
    const bankId = String(formData.get("bankId") ?? "");
    const bloodGroup = String(formData.get("bloodGroup") ?? "");
    const unitsAvailable = Number(formData.get("unitsAvailable") ?? 0);
    if (!bankId || !BLOOD_GROUPS.includes(bloodGroup as BloodGroup)) return;
    if (!Number.isFinite(unitsAvailable) || unitsAvailable < 0) return;
    await upsertBloodBankStock({
      bankId,
      bloodGroup: bloodGroup as BloodGroup,
      unitsAvailable,
      source: "Admin update",
    });
    await recordAdminAction(session ?? "admin", "blood_bank.stock_update", bankId, {
      bloodGroup,
      unitsAvailable,
    });
  }

  async function recordFulfillmentBank(formData: FormData) {
    "use server";
    const code = String(formData.get("code") ?? "").trim();
    const choice = String(formData.get("bankStock") ?? "");
    const separator = choice.indexOf(":");
    if (!code || separator <= 0) {
      redirect("/admin/blood-banks?error=bank_fulfill");
    }
    const bankId = choice.slice(0, separator);
    const bloodGroup = choice.slice(separator + 1);
    const unitsUsed = Number(formData.get("unitsUsed") ?? 0);
    if (!BLOOD_GROUPS.includes(bloodGroup as BloodGroup)) {
      redirect("/admin/blood-banks?error=bank_fulfill");
    }
    const ok = await recordRequestFulfilledBank({
      code,
      bankId,
      bloodGroup: bloodGroup as BloodGroup,
      unitsUsed,
    });
    if (!ok) redirect("/admin/blood-banks?error=bank_fulfill");
    await recordAdminAction(session ?? "admin", "blood_bank.record_fulfillment", code, {
      bankId,
      bloodGroup,
      unitsUsed,
    });
    revalidatePath("/admin/blood-banks");
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.bloodBankStockTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.bloodBankStockLead}</p>
      {error === "bank_fulfill" && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-blood/25 bg-blush px-4 py-3 text-sm font-medium text-blood-dark"
        >
          {t.admin.bloodBankFulfillFailed}
        </p>
      )}
      <form action={updateStock} className="card mt-6 grid gap-3 p-4 sm:grid-cols-4">
        <label className="text-xs text-ink-soft">
          {t.admin.bloodBankStockBank}
          <select name="bankId" required className="mt-1 w-full rounded border border-line px-2 py-1.5 text-sm">
            {banks.map((bank) => (
              <option key={bank.id} value={bank.id}>
                {bank.name} ({bank.district})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-soft">
          {t.admin.bloodBankStockGroup}
          <select name="bloodGroup" required className="mt-1 w-full rounded border border-line px-2 py-1.5 text-sm">
            {BLOOD_GROUPS.map((group) => (
              <option key={group} value={group}>{group}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-ink-soft">
          {t.admin.bloodBankStockUnits}
          <input
            name="unitsAvailable"
            type="number"
            min={0}
            required
            defaultValue={0}
            className="mt-1 w-full rounded border border-line px-2 py-1.5 text-sm"
          />
        </label>
        <div className="flex items-end">
          <button type="submit" className="btn btn-blood min-h-10 px-3 text-xs">
            {t.admin.bloodBankStockSave}
          </button>
        </div>
      </form>
      <section className="mt-8">
        <h2 className="text-xl font-bold text-ink">{t.admin.bloodBankFulfillTitle}</h2>
        <p className="mt-1 text-sm text-ink-soft">{t.admin.bloodBankFulfillLead}</p>
        <div className="mt-4 space-y-2">
          {awaiting.length === 0 && (
            <p className="text-sm text-ink-soft">{t.admin.bloodBankFulfillEmpty}</p>
          )}
          {awaiting.map((request) => {
            const compatible = (COMPATIBLE_DONORS[request.bloodGroup] ?? []) as string[];
            const options = stock.filter((row) => {
              const bank = bankById.get(row.bankId);
              return (
                Boolean(bank) &&
                bank?.district === request.district &&
                row.unitsAvailable > 0 &&
                compatible.includes(row.bloodGroup)
              );
            });
            return (
              <div key={request.id} className="card p-3 text-sm">
                <div className="font-semibold text-ink">
                  {t.admin.bloodBankFulfillRequest}: {request.shortCode} · {request.bloodGroup} · {request.district} · {request.hospitalName}
                </div>
                {options.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-soft">{t.admin.bloodBankFulfillNoStock}</p>
                ) : (
                  <form action={recordFulfillmentBank} className="mt-2 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="code" value={request.shortCode} />
                    <label className="text-xs text-ink-soft">
                      {t.admin.bloodBankFulfillBank}
                      <select name="bankStock" required className="mt-1 block rounded border border-line px-2 py-1.5 text-sm">
                        <option value="">{t.admin.bloodBankFulfillSelect}</option>
                        {options.map((row) => {
                          const bank = bankById.get(row.bankId);
                          return (
                            <option key={`${row.bankId}:${row.bloodGroup}`} value={`${row.bankId}:${row.bloodGroup}`}>
                              {bank?.name ?? row.bankId} · {row.bloodGroup} · {row.unitsAvailable} {t.common.units}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <label className="text-xs text-ink-soft">
                      {t.admin.bloodBankFulfillUnits}
                      <input
                        name="unitsUsed"
                        type="number"
                        min={1}
                        max={request.unitsNeeded}
                        required
                        defaultValue={request.unitsNeeded}
                        className="mt-1 block w-20 rounded border border-line px-2 py-1.5 text-sm"
                      />
                    </label>
                    <button type="submit" className="btn btn-outline min-h-10 px-3 text-xs">
                      {t.admin.bloodBankFulfillSave}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <div className="mt-6 space-y-2">
        {stock.length === 0 && (
          <p className="text-sm text-ink-soft">{t.admin.bloodBankStockEmpty}</p>
        )}
        {stock.map((row) => {
          const bank = banks.find((b) => b.id === row.bankId);
          return (
            <div key={`${row.bankId}-${row.bloodGroup}`} className="card p-3 text-sm">
              <span className="font-semibold">{bank?.name ?? row.bankId}</span>{" "}
              · {row.bloodGroup} · {row.unitsAvailable} units ·{" "}
              {t.admin.bloodBankStockFallback.replace(
                "{n}",
                String(row.fallbackCount),
              )}{" "}
              ·{" "}
              {t.admin.bloodBankStockFulfilled.replace(
                "{n}",
                String(row.fulfilledCount),
              )}{" "}
              · {row.updatedAt}
            </div>
          );
        })}
      </div>
    </main>
  );
}