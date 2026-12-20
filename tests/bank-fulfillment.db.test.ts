import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { Pool } from "pg";

/**
 * The bank fulfillment credit path uses a transaction, a CTE and a few
 * validation queries. The memory tests cannot catch a broken SQL statement,
 * so this file drives the real repository functions against PostgreSQL.
 * Skipped unless TEST_DATABASE_URL is set; CI provides a postgres service.
 */
const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

let db: typeof import("../src/server/db");
let admin: Pool;

async function approvedBank(input: {
  name: string;
  district?: string;
  city?: string;
  phone: string;
}) {
  const created = await db.addPendingBloodBank({
    name: input.name,
    district: input.district ?? "Kathmandu",
    city: input.city ?? "Kathmandu",
    address: "Test Road",
    phone: input.phone,
  });
  await db.approveBloodBank(created.id);
  return created;
}

async function newRequest(contactPhone: string) {
  return db.createRequest({
    bloodGroup: "A+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone,
  });
}

async function stockCounts() {
  const stock = await db.listBloodBankStock();
  return new Map(
    stock.map((row) => [`${row.bankId}:${row.bloodGroup}`, row.fulfilledCount]),
  );
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL_POOLED = url;
  process.env.DATABASE_URL = url;
  db = await import("../src/server/db");
  admin = new Pool({ connectionString: url, max: 1, ssl: false });
  // First read creates the schema; truncating before that would fail.
  await db.countActiveRequestsForPhone("+9779800000000");
});

beforeEach(async () => {
  if (skip) return;
  await admin.query(
    "TRUNCATE blood_requests, blood_banks, blood_bank_stock CASCADE",
  );
});

after(async () => {
  if (admin) await admin.end();
});

test("fulfillment without a recorded bank credits no bank", { skip }, async () => {
  const first = await approvedBank({
    name: "First Bank",
    phone: "+9779800000204",
  });
  const second = await approvedBank({
    name: "Second Bank",
    phone: "+9779800000205",
  });
  await db.upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: first.id, bloodGroup: "O-", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 2 });

  const fulfilled = await newRequest("9800000001");
  await db.setRequestStatus(fulfilled.shortCode, "FULFILLED");
  const arranged = await newRequest("9800000002");
  await db.setRequestOutcome(arranged.shortCode, "ARRANGED");

  const counts = await stockCounts();
  assert.equal(counts.size, 3);
  assert.ok([...counts.values()].every((count) => count === 0));
});

test("recording the fulfilling bank credits only that bank and group once", { skip }, async () => {
  const first = await approvedBank({
    name: "Chosen Bank",
    phone: "+9779800000206",
  });
  const second = await approvedBank({
    name: "Other Bank",
    phone: "+9779800000207",
  });
  await db.upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: first.id, bloodGroup: "O-", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await newRequest("9800000003");
  await db.setRequestStatus(request.shortCode, "FULFILLED");
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: first.id,
      bloodGroup: "A+",
    }),
    true,
  );
  await db.setRequestStatus(request.shortCode, "FULFILLED");
  await db.setRequestOutcome(request.shortCode, "ARRANGED");
  await db.recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: first.id,
    bloodGroup: "A+",
  });

  const counts = await stockCounts();
  assert.equal(counts.get(`${first.id}:A+`), 1);
  assert.equal(counts.get(`${first.id}:O-`), 0);
  assert.equal(counts.get(`${second.id}:A+`), 0);

  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.fulfilledBankId, first.id);
  assert.equal(stored.fulfilledBankGroup, "A+");
  assert.ok(stored.bankCreditedAt);
});

test("recording a bank before the arranged outcome credits once through SQL", { skip }, async () => {
  const bank = await approvedBank({
    name: "Arranged Bank",
    phone: "+9779800000210",
  });
  await db.upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await newRequest("9800000004");
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: bank.id,
      bloodGroup: "A+",
    }),
    true,
  );
  let counts = await stockCounts();
  assert.equal(counts.get(`${bank.id}:A+`), 0);
  let stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.bankCreditedAt, null);

  await db.setRequestOutcome(request.shortCode, "ARRANGED");
  await db.setRequestStatus(request.shortCode, "FULFILLED");
  await db.setRequestOutcome(request.shortCode, "ARRANGED");
  counts = await stockCounts();
  assert.equal(counts.get(`${bank.id}:A+`), 1);
  stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.ok(stored.bankCreditedAt);
});

test("changing the recorded bank moves one fulfillment", { skip }, async () => {
  const first = await approvedBank({
    name: "Move From Bank",
    phone: "+9779800000208",
  });
  const second = await approvedBank({
    name: "Move To Bank",
    phone: "+9779800000209",
  });
  await db.upsertBloodBankStock({ bankId: first.id, bloodGroup: "A+", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: second.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await newRequest("9800000005");
  await db.setRequestStatus(request.shortCode, "FULFILLED");
  await db.recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: first.id,
    bloodGroup: "A+",
  });
  await db.recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: second.id,
    bloodGroup: "A+",
  });
  await db.recordRequestFulfilledBank({
    code: request.shortCode,
    bankId: second.id,
    bloodGroup: "A+",
  });

  const counts = await stockCounts();
  assert.equal(counts.get(`${first.id}:A+`), 0);
  assert.equal(counts.get(`${second.id}:A+`), 1);
  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.fulfilledBankId, second.id);
  assert.ok(stored.bankCreditedAt);
});

test("rejects a bank outside the district, an incompatible group, missing stock, or an unapproved bank", { skip }, async () => {
  const local = await approvedBank({
    name: "Local Bank",
    phone: "+9779800000211",
  });
  await db.upsertBloodBankStock({ bankId: local.id, bloodGroup: "A+", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: local.id, bloodGroup: "O-", unitsAvailable: 2 });
  await db.upsertBloodBankStock({ bankId: local.id, bloodGroup: "B+", unitsAvailable: 2 });
  const remote = await approvedBank({
    name: "Remote Bank",
    district: "Pokhara",
    city: "Pokhara",
    phone: "+9779800000212",
  });
  await db.upsertBloodBankStock({ bankId: remote.id, bloodGroup: "A+", unitsAvailable: 2 });
  const pending = await db.addPendingBloodBank({
    name: "Pending Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Test Road",
    phone: "+9779800000213",
  });
  await db.upsertBloodBankStock({ bankId: pending.id, bloodGroup: "A+", unitsAvailable: 2 });

  const request = await newRequest("9800000006");
  await db.setRequestStatus(request.shortCode, "FULFILLED");

  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: remote.id,
      bloodGroup: "A+",
    }),
    false,
  );
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: local.id,
      bloodGroup: "B+",
    }),
    false,
  );
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: local.id,
      bloodGroup: "A-",
    }),
    false,
  );
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: request.shortCode,
      bankId: pending.id,
      bloodGroup: "A+",
    }),
    false,
  );
  assert.equal(
    await db.recordRequestFulfilledBank({
      code: "UNKNOWN",
      bankId: local.id,
      bloodGroup: "A+",
    }),
    false,
  );

  const counts = await stockCounts();
  assert.ok([...counts.values()].every((count) => count === 0));
  const stored = await db.getRequestByCode(request.shortCode);
  assert.ok(stored);
  assert.equal(stored.fulfilledBankId, null);
  assert.equal(stored.bankCreditedAt, null);
});

test("lists closed requests waiting for a bank record", { skip }, async () => {
  const bank = await approvedBank({
    name: "Waiting Bank",
    phone: "+9779800000214",
  });
  await db.upsertBloodBankStock({ bankId: bank.id, bloodGroup: "A+", unitsAvailable: 2 });

  const fulfilled = await newRequest("9800000007");
  await db.setRequestStatus(fulfilled.shortCode, "FULFILLED");

  const arranged = await newRequest("9800000008");
  await db.setRequestOutcome(arranged.shortCode, "ARRANGED");

  const escalated = await newRequest("9800000009");
  await db.markRequestEscalated(escalated.id);
  await db.setRequestStatus(escalated.shortCode, "FULFILLED");

  const active = await newRequest("9800000010");
  await db.markRequestEscalated(active.id);

  let awaiting = await db.listRequestsAwaitingFulfilledBank();
  assert.deepEqual(
    awaiting.map((request) => request.shortCode).sort(),
    [fulfilled.shortCode, arranged.shortCode, escalated.shortCode].sort(),
  );
  assert.ok(!awaiting.some((request) => request.shortCode === active.shortCode));

  const limited = await db.listRequestsAwaitingFulfilledBank(1);
  assert.equal(limited.length, 1);

  await db.recordRequestFulfilledBank({
    code: fulfilled.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
  });
  awaiting = await db.listRequestsAwaitingFulfilledBank();
  assert.deepEqual(
    awaiting.map((request) => request.shortCode).sort(),
    [arranged.shortCode, escalated.shortCode].sort(),
  );

  await db.recordRequestFulfilledBank({
    code: arranged.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
  });
  await db.recordRequestFulfilledBank({
    code: escalated.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
  });
  awaiting = await db.listRequestsAwaitingFulfilledBank();
  assert.equal(awaiting.length, 0);
});
