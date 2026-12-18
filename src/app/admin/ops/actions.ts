"use server";

import { revalidatePath } from "next/cache";
import { retryFailedDonorAlerts } from "@/server/alerts";
import { getAdminSession } from "@/server/auth/admin";
import { logCronRun } from "@/server/cron-runs";

export async function retryFailedAlertsAction(): Promise<void> {
  const session = await getAdminSession();
  if (!session) throw new Error("Unauthorized");
  try {
    const result = await retryFailedDonorAlerts();
    await logCronRun("retry-alerts", "SUCCESS", { manual: true, ...result });
  } catch (error) {
    await logCronRun("retry-alerts", "FAILED", {
      manual: true,
      error: (error as Error).message,
    });
    throw error;
  }
  revalidatePath("/admin/ops");
}
