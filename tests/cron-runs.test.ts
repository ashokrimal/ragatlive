import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { cronRunStaleness } from "../src/server/cron-runs";
import {
  listLatestCronRuns,
  recordCronRun,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("cron runs are recorded and listed as the latest run per job", async () => {
  clearMemoryStore();
  await recordCronRun("expire", "SUCCESS", { expired: 1 });
  await recordCronRun("purge", "FAILED", { error: "boom" });
  const newer = await recordCronRun("expire", "SUCCESS", { expired: 2 });

  const latest = await listLatestCronRuns();
  const expire = latest.find((run) => run.job === "expire");
  const purge = latest.find((run) => run.job === "purge");
  assert.equal(latest.length, 2);
  assert.equal(expire?.ranAt, newer.ranAt);
  assert.deepEqual(expire?.summary, { expired: 2 });
  assert.equal(purge?.status, "FAILED");
});

test("cron staleness marks missing and old runs stale", () => {
  const now = Date.UTC(2026, 11, 18, 12, 0, 0);
  assert.equal(cronRunStaleness("expire", null, now).stale, true);
  assert.equal(
    cronRunStaleness("expire", new Date(now - 27 * 3600_000).toISOString(), now)
      .stale,
    true,
  );
  assert.equal(
    cronRunStaleness("expire", new Date(now - 60_000).toISOString(), now).stale,
    false,
  );
  assert.equal(
    cronRunStaleness(
      "predictive-alerts",
      new Date(now - 6 * 24 * 3600_000).toISOString(),
      now,
    ).stale,
    false,
  );
});

test("every cron route records its run", async () => {
  const routes = [
    "expire",
    "retry-alerts",
    "purge",
    "donor-refresh",
    "predictive-alerts",
    "renew-reminders",
  ];
  for (const route of routes) {
    const source = await read(`src/app/api/cron/${route}/route.ts`);
    assert.match(source, /logCronRun\(/, `${route} does not log runs`);
    assert.match(source, /"SUCCESS"/, `${route} does not log success`);
    assert.match(source, /"FAILED"/, `${route} does not log failure`);
  }
});

test("the operator page is admin-only and offers a retry action", async () => {
  const page = await read("src/app/admin/ops/page.tsx");
  assert.match(page, /getAdminSession\(\)/);
  assert.match(page, /redirect\("\/admin\/login"\)/);
  assert.match(page, /cronRunStaleness/);
  assert.match(page, /listLatestCronRuns/);
  assert.match(page, /listFailedDonorAlerts/);
  assert.match(page, /retryFailedAlertsAction/);

  const action = await read("src/app/admin/ops/actions.ts");
  assert.match(action, /getAdminSession\(\)/);
  assert.match(action, /retryFailedDonorAlerts\(\)/);
  assert.match(action, /revalidatePath\("\/admin\/ops"\)/);
});
