import { getAdminSession, recordAdminAction } from "@/server/auth/admin";
import { getServerDict } from "@/shared/i18n/server";
import { redirect } from "next/navigation";
import {
  listApprovedBloodBanks,
  listBloodBankStock,
  upsertBloodBankStock,
} from "@/server/db";
import { BLOOD_GROUPS, type BloodGroup } from "@/shared/types";

export const dynamic = "force-dynamic";

export default async function AdminBloodBanksPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const t = await getServerDict();
  const [banks, stock] = await Promise.all([
    listApprovedBloodBanks(),
    listBloodBankStock(),
  ]);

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
    recordAdminAction(session ?? "admin", "blood_bank.stock_update", bankId, {
      bloodGroup,
      unitsAvailable,
    });
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink">{t.admin.bloodBankStockTitle}</h1>
      <p className="mt-1 text-sm text-ink-soft">{t.admin.bloodBankStockLead}</p>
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