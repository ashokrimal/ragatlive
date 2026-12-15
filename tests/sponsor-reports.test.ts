import assert from "node:assert/strict";
import test from "node:test";

import { tierForAmount } from "../src/data/supporters";
import { POST as postReport } from "../src/app/api/sponsor-reports/route";
import {
  GET as getQueue,
  PATCH as patchQueue,
} from "../src/app/api/admin/sponsors/route";
import {
  addSponsorReport,
  approveSponsorReport,
  hideSponsorReport,
  listApprovedSupporters,
  listSponsorReports,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

function reportRequest(ip: string, body: Record<string, unknown>) {
  return new Request("http://localhost:3000/api/sponsor-reports", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

test("each amount picks the matching supporter tier", () => {
  assert.equal(tierForAmount(null), "seed");
  assert.equal(tierForAmount(undefined), "seed");
  assert.equal(tierForAmount(0), "seed");
  assert.equal(tierForAmount(499), "seed");
  assert.equal(tierForAmount(500), "friend");
  assert.equal(tierForAmount(1999), "friend");
  assert.equal(tierForAmount(2000), "patron");
  assert.equal(tierForAmount(4999), "patron");
  assert.equal(tierForAmount(5000), "champion");
});

test("a report stays off the wall until the owner approves it", async () => {
  clearMemoryStore();
  const report = await addSponsorReport({
    method: "esewa",
    amount: 500,
    donorName: "Sita Gurung",
    message: "For Nepal.",
    reportedOn: "2026-12-10",
  });

  assert.equal(report.status, "PENDING");
  assert.equal((await listApprovedSupporters()).length, 0);
  assert.equal((await listSponsorReports("PENDING")).length, 1);

  assert.equal(await approveSponsorReport(report.id), true);
  const wall = await listApprovedSupporters();
  assert.equal(wall.length, 1);
  assert.deepEqual(wall[0], {
    name: "Sita Gurung",
    tier: "friend",
    message: "For Nepal.",
    date: "2026-12-10",
  });
});

test("an anonymous report never reaches the wall", async () => {
  clearMemoryStore();
  const report = await addSponsorReport({
    method: "khalti",
    amount: 1000,
    donorName: null,
    reportedOn: "2026-12-11",
  });
  assert.equal(await approveSponsorReport(report.id), true);
  assert.equal((await listApprovedSupporters()).length, 0);
});

test("a hidden report leaves the wall", async () => {
  clearMemoryStore();
  const report = await addSponsorReport({
    method: "connectips",
    amount: 2000,
    donorName: "Ramesh K.",
    reportedOn: "2026-12-12",
  });
  assert.equal(await approveSponsorReport(report.id), true);
  assert.equal((await listApprovedSupporters()).length, 1);
  assert.equal(await hideSponsorReport(report.id), true);
  assert.equal((await listApprovedSupporters()).length, 0);
  assert.equal(await hideSponsorReport(report.id), false);
});

test("the report route rejects bad input and stores a pending report", async () => {
  clearMemoryStore();

  const badMethod = await postReport(
    reportRequest("198.51.100.80", { method: "cash", reportedOn: "2026-12-10" }),
  );
  assert.equal(badMethod.status, 400);

  const futureDate = await postReport(
    reportRequest("198.51.100.81", {
      method: "esewa",
      reportedOn: "2999-01-01",
    }),
  );
  assert.equal(futureDate.status, 400);

  const badDate = await postReport(
    reportRequest("198.51.100.82", {
      method: "esewa",
      reportedOn: "2026-02-30",
    }),
  );
  assert.equal(badDate.status, 400);

  const badAmount = await postReport(
    reportRequest("198.51.100.83", {
      method: "esewa",
      reportedOn: "2026-12-10",
      amount: "abc",
    }),
  );
  assert.equal(badAmount.status, 400);

  const longName = await postReport(
    reportRequest("198.51.100.84", {
      method: "esewa",
      reportedOn: "2026-12-10",
      donorName: "x".repeat(61),
    }),
  );
  assert.equal(longName.status, 400);

  const good = await postReport(
    reportRequest("198.51.100.85", {
      method: "esewa",
      reportedOn: "2026-12-10",
      amount: 100,
      donorName: "Hari B.",
      message: "Keep going.",
    }),
  );
  assert.equal(good.status, 201);
  const created = (await good.json()) as { ok: boolean; id: string };
  assert.equal(created.ok, true);

  const pending = await listSponsorReports("PENDING");
  assert.equal(pending.length, 1);
  assert.equal(pending[0].method, "esewa");
  assert.equal(pending[0].amount, 100);
  assert.equal(pending[0].donorName, "Hari B.");
  assert.equal((await listApprovedSupporters()).length, 0);
});

test("the report route rate-limits one connection", async () => {
  clearMemoryStore();
  let last = 0;
  for (let i = 0; i < 11; i++) {
    const res = await postReport(
      reportRequest("198.51.100.90", {
        method: "other",
        reportedOn: "2026-12-10",
      }),
    );
    last = res.status;
  }
  assert.equal(last, 429);
});

test("the admin queue needs the secret and can approve or hide", async () => {
  clearMemoryStore();
  const previous = process.env.REPORTS_SECRET;
  process.env.REPORTS_SECRET = "test-secret";
  try {
    const report = await addSponsorReport({
      method: "global-ime",
      amount: 5000,
      donorName: "Champion Donor",
      reportedOn: "2026-12-13",
    });

    const noAuth = await getQueue(
      new Request("http://localhost:3000/api/admin/sponsors"),
    );
    assert.equal(noAuth.status, 401);

    const patch = (action: string) =>
      patchQueue(
        new Request("http://localhost:3000/api/admin/sponsors", {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            authorization: "Bearer test-secret",
          },
          body: JSON.stringify({ id: report.id, action }),
        }),
      );

    assert.equal((await patch("approve")).status, 200);
    assert.equal((await listApprovedSupporters())[0]?.tier, "champion");
    assert.equal((await patch("hide")).status, 200);
    assert.equal((await listApprovedSupporters()).length, 0);
    assert.equal((await patch("explode")).status, 400);
  } finally {
    if (previous === undefined) delete process.env.REPORTS_SECRET;
    else process.env.REPORTS_SECRET = previous;
  }
});
