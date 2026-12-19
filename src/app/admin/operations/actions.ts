"use server";

import { revalidatePath } from "next/cache";

import { getAdminSession } from "@/server/auth/admin";
import { markRequestEscalated, setRequestStatus } from "@/server/db";

export async function fulfillRequestAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const code = String(formData.get("code") ?? "").trim();
  if (!code) return;
  await setRequestStatus(code, "FULFILLED");
  revalidatePath("/admin/operations");
}

export async function escalateRequestAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  await markRequestEscalated(id);
  revalidatePath("/admin/operations");
}
