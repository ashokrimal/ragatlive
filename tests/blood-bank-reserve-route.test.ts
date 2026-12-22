import assert from "node:assert/strict";
import test from "node:test";

import { DELETE, POST } from "../src/app/api/requests/[code]/reserve-bank/route";
import {
  addPendingBloodBank,
  approveBloodBank,
  createRequest,
  getRequestByCode,
  listBloodBankStock,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

async function approvedBank(name: string, phone: string) {
  const created = await addPendingBloodBank({
    name,
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Test Road",
    phone,
  });
  await approveBloodBank(created.id);
  await upsertBloodBankStock({
    bankId: created.id,
    bloodGroup: "A+",
    unitsAvailable: 5,
  });
  return created;
}

async function newRequest() {
  return createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
  });
}

function reserveCall(
  code: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return POST(
    new Request(`http://localhost/api/requests/${code}/reserve-bank`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ code }) },
  );
}

function releaseCall(code: string, closeToken?: string): Promise<Response> {
  const query = closeToken ? `?closeToken=${encodeURIComponent(closeToken)}` : "";
  return DELETE(
    new Request(`http://localhost/api/requests/${code}/reserve-bank${query}`, {
      method: "DELETE",
    }),
    { params: Promise.resolve({ code }) },
  );
}

test("reserve refuses a missing or wrong close token without touching stock", async () => {
  memResetStore();
  const bank = await approvedBank("Route Guard Bank", "+9779800000911");
  const request = await newRequest();

  const missing = await reserveCall(request.shortCode, {
    bankId: bank.id,
    bloodGroup: "A+",
    units: 2,
  });
  assert.equal(missing.status, 403);

  const wrong = await reserveCall(request.shortCode, {
    bankId: bank.id,
    bloodGroup: "A+",
    units: 2,
    closeToken: "not-the-token",
  });
  assert.equal(wrong.status, 403);

  const stock = (await listBloodBankStock()).find((s) => s.bankId === bank.id);
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
  const stored = await getRequestByCode(request.shortCode);
  assert.ok(!stored?.reservedBankId);
});

test("reserve works with the correct close token", async () => {
  memResetStore();
  const bank = await approvedBank("Route Normal Bank", "+9779800000912");
  const request = await newRequest();

  const res = await reserveCall(request.shortCode, {
    bankId: bank.id,
    bloodGroup: "A+",
    units: 2,
    closeToken: request.closeToken,
  });
  assert.equal(res.status, 200);

  const stock = (await listBloodBankStock()).find((s) => s.bankId === bank.id);
  assert.equal(stock?.unitsAvailable, 3);
  assert.equal(stock?.reservedUnits, 2);
  const stored = await getRequestByCode(request.shortCode);
  assert.equal(stored?.reservedBankId, bank.id);
});

test("release refuses a missing or wrong close token and keeps the reservation", async () => {
  memResetStore();
  const bank = await approvedBank("Route Release Guard Bank", "+9779800000913");
  const request = await newRequest();
  const held = await reserveCall(request.shortCode, {
    bankId: bank.id,
    bloodGroup: "A+",
    units: 2,
    closeToken: request.closeToken,
  });
  assert.equal(held.status, 200);

  assert.equal((await releaseCall(request.shortCode)).status, 403);
  assert.equal((await releaseCall(request.shortCode, "wrong")).status, 403);

  const stock = (await listBloodBankStock()).find((s) => s.bankId === bank.id);
  assert.equal(stock?.unitsAvailable, 3);
  assert.equal(stock?.reservedUnits, 2);
  const stored = await getRequestByCode(request.shortCode);
  assert.equal(stored?.reservedBankId, bank.id);
});

test("release works with the correct close token", async () => {
  memResetStore();
  const bank = await approvedBank("Route Release Bank", "+9779800000914");
  const request = await newRequest();
  await reserveCall(request.shortCode, {
    bankId: bank.id,
    bloodGroup: "A+",
    units: 2,
    closeToken: request.closeToken,
  });

  const res = await releaseCall(request.shortCode, request.closeToken);
  assert.equal(res.status, 200);

  const stock = (await listBloodBankStock()).find((s) => s.bankId === bank.id);
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
  const stored = await getRequestByCode(request.shortCode);
  assert.equal(stored?.reservedBankId, null);
});
