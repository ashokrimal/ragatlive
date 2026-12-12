import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function read(path: string): string {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

test("the pre-expiry sweep does not depend on the daily Vercel cron", () => {
  const vercel = JSON.parse(read("vercel.json")) as {
    crons?: Array<{ path: string; schedule: string }>;
  };
  const renew = (vercel.crons ?? []).find(
    (job) => job.path === "/api/cron/renew-reminders",
  );
  assert.equal(renew, undefined, "the daily Vercel cron is too rare");
});

test("GitHub Actions runs the sweep every five minutes", () => {
  const workflow = read(".github/workflows/renew-reminders.yml");
  assert.match(workflow, /cron:\s*"\*\/5 \* \* \* \*"/);
  assert.match(workflow, /\/api\/cron\/renew-reminders/);
  assert.match(workflow, /secrets\.CRON_SECRET/);
});
