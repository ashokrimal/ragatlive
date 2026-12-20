"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAdminSession, recordAdminAction } from "@/server/auth/admin";
import {
  markRequestEscalated,
  recordRequestFulfilledBank,
  setRequestStatus,
} from "@/server/db";
import { BLOOD_GROUPS, type BloodGroup } from "@/shared/types";

export async function fulfillRequestAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return;
  await setRequestStatus(code, "FULFILLED");
  const choice = String(formData.get("bankStock") ?? "").trim();
  const unitsUsed = Number(formData.get("unitsUsed") ?? 0);
  const separator = choice.indexOf(":");
  let bankFailed = false;
  if (separator > 0) {
    const bankId = choice.slice(0, separator);
    const bloodGroup = choice.slice(separator + 1);
    if (!BLOOD_GROUPS.includes(bloodGroup as BloodGroup)) {
      bankFailed = true;
    } else {
      const ok = await recordRequestFulfilledBank({
        code,
        bankId,
        bloodGroup: bloodGroup as BloodGroup,
        unitsUsed,
      });
      if (ok) {
        await recordAdminAction(
          session,
          "blood_bank.record_fulfillment",
          code,
          { bankId, bloodGroup, unitsUsed },
        );
      } else {
        bankFailed = true;
      }
    }
  }
  revalidatePath("/admin/operations");
  revalidatePath("/admin/blood-banks");
  if (bankFailed) redirect("/admin/operations?error=bank_fulfill");
}

export async function escalateRequestAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  await markRequestEscalated(id);
  revalidatePath("/admin/operations");
}
