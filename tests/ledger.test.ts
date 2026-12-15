import assert from "node:assert/strict";
import test from "node:test";

import {
  buildLedger,
  incomeFromReports,
  LEDGER_COST_KINDS,
  LEDGER_EXPENSES,
  LEDGER_INCOME,
  LEDGER_METHOD_KEYS,
  type LedgerExpense,
  type LedgerIncome,
} from "../src/data/ledger";
import { en } from "../src/shared/i18n/locales/en";
import {
  addSponsorReport,
  approveSponsorReport,
  listSponsorReports,
  SPONSOR_METHODS,
} from "../src/server/db";

function clearMemoryStore() {
  (
    globalThis as unknown as { __ragatLiveMemoryDb?: unknown }
  ).__ragatLiveMemoryDb = undefined;
}

test("the published ledger data starts empty", () => {
  assert.deepEqual(LEDGER_EXPENSES, []);
  assert.deepEqual(LEDGER_INCOME, []);
});

test("an empty ledger gives zero totals and an empty state", () => {
  const ledger = buildLedger([], [], 2026);
  assert.equal(ledger.isEmpty, true);
  assert.deepEqual(ledger.incomeRows, []);
  assert.deepEqual(ledger.expenseRows, []);
  assert.equal(ledger.year, 2026);
  assert.equal(ledger.yearIncome, 0);
  assert.equal(ledger.yearExpense, 0);
  assert.equal(ledger.balance, 0);
  for (const kind of LEDGER_COST_KINDS) assert.equal(ledger.paidByKind[kind], 0);
});

test("the ledger adds up the year totals, the balance and the cost kinds", () => {
  const incomes: LedgerIncome[] = [
    { id: "in-1", date: "2026-01-10", method: "esewa", amount: 1000, name: "Sita" },
    { id: "in-2", date: "2026-03-05", method: "khalti", amount: 500, name: "" },
    { id: "in-3", date: "2025-12-20", method: "github", amount: 400 },
  ];
  const expenses: LedgerExpense[] = [
    { id: "out-1", date: "2026-02-01", kind: "hosting", amount: 300 },
    { id: "out-2", date: "2026-02-15", kind: "hosting", amount: 300 },
    { id: "out-3", date: "2026-04-02", kind: "domain", amount: 1200 },
    { id: "out-4", date: "2025-11-11", kind: "messaging", amount: 200 },
  ];

  const ledger = buildLedger(incomes, expenses, 2026);
  assert.equal(ledger.isEmpty, false);
  assert.equal(ledger.yearIncome, 1500);
  assert.equal(ledger.yearExpense, 1800);
  // All time: 1900 in, 2000 out.
  assert.equal(ledger.balance, -100);
  assert.equal(ledger.paidByKind.hosting, 600);
  assert.equal(ledger.paidByKind.domain, 1200);
  assert.equal(ledger.paidByKind.messaging, 200);
  assert.equal(ledger.paidByKind.other, 0);

  // Newest first in each list.
  assert.deepEqual(
    ledger.incomeRows.map((row) => row.id),
    ["in-2", "in-1", "in-3"],
  );
  assert.deepEqual(
    ledger.expenseRows.map((row) => row.id),
    ["out-3", "out-2", "out-1", "out-4"],
  );
});

test("a line with no public name stays anonymous and carries no link", () => {
  const ledger = buildLedger(
    [
      {
        id: "in-1",
        date: "2026-05-01",
        method: "connectips",
        amount: 700,
        name: "   ",
        url: "https://example.com/secret",
      },
      {
        id: "in-2",
        date: "2026-05-02",
        method: "kofi",
        amount: 250,
        name: "Hari",
        url: "javascript:alert(1)",
      },
      {
        id: "in-3",
        date: "2026-05-03",
        method: "github",
        amount: 900,
        name: "Maya",
        url: "https://github.com/maya",
      },
    ],
    [],
    2026,
  );
  const byId = Object.fromEntries(ledger.incomeRows.map((row) => [row.id, row]));
  assert.equal(byId["in-1"].name, null);
  assert.equal(byId["in-1"].url, null);
  assert.equal(byId["in-2"].name, "Hari");
  assert.equal(byId["in-2"].url, null);
  assert.equal(byId["in-3"].name, "Maya");
  assert.equal(byId["in-3"].url, "https://github.com/maya");
});

test("bad amounts and empty notes are dropped or cleaned", () => {
  const ledger = buildLedger(
    [
      { id: "bad-1", date: "2026-01-01", method: "other", amount: 0 },
      { id: "bad-2", date: "2026-01-01", method: "other", amount: 100 },
    ],
    [
      { id: "out-1", date: "2026-01-02", kind: "other", note: "  ", amount: 50 },
    ],
    2026,
  );
  assert.deepEqual(ledger.incomeRows.map((row) => row.id), ["bad-2"]);
  assert.equal(ledger.expenseRows[0].note, null);
});

test("only approved reports with an amount become money in", async () => {
  clearMemoryStore();
  const approved = await addSponsorReport({
    method: "esewa",
    amount: 500,
    donorName: "Sita Gurung",
    message: null,
    reportedOn: "2026-12-10",
  });
  await approveSponsorReport(approved.id);

  const pending = await addSponsorReport({
    method: "khalti",
    amount: 900,
    donorName: "Not Yet",
    reportedOn: "2026-12-11",
  });
  const noAmount = await addSponsorReport({
    method: "kofi",
    donorName: "No Amount",
    reportedOn: "2026-12-11",
  });
  await approveSponsorReport(noAmount.id);
  const anonymous = await addSponsorReport({
    method: "connectips",
    amount: 200,
    donorName: null,
    reportedOn: "2026-12-12",
  });
  await approveSponsorReport(anonymous.id);

  const rows = await listSponsorReports("APPROVED");
  const ledger = buildLedger(incomeFromReports(rows), [], 2026);

  // The pending report and the approved report without an amount are skipped.
  assert.equal(ledger.incomeRows.length, 2);
  assert.ok(!ledger.incomeRows.some((row) => row.id === pending.id));
  assert.ok(!ledger.incomeRows.some((row) => row.id === noAmount.id));

  const sita = ledger.incomeRows.find((row) => row.id === approved.id);
  assert.equal(sita?.name, "Sita Gurung");
  assert.equal(sita?.method, "esewa");
  assert.equal(sita?.amount, 500);
  assert.equal(sita?.url, null);

  const anon = ledger.incomeRows.find((row) => row.id === anonymous.id);
  assert.equal(anon?.name, null);
  assert.equal(anon?.url, null);

  assert.equal(ledger.yearIncome, 700);
  assert.equal(ledger.balance, 700);
});

test("every payment method has a ledger label in English", () => {
  const support = en.support as Record<string, unknown>;
  for (const method of SPONSOR_METHODS) {
    const key = LEDGER_METHOD_KEYS[method];
    assert.ok(key, `no ledger label key for ${method}`);
    assert.equal(typeof support[key], "string");
  }
});
