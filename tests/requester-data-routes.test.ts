import assert from "node:assert/strict";
import test from "node:test";

import { DELETE as deleteData } from "../src/app/api/requests/[code]/data/route";
import { GET as exportData } from "../src/app/api/requests/[code]/export-data/route";
import {
  addPendingBloodBank,
  approveBloodBank,
  createRequest,
  getRequestByCode,
  listBloodBankStock,
  reserveBankStock,
  upsertBloodBankStock,
} from "../src/server/db";
import { memResetStore } from "../src/server/db/memory";

async function newRequest() {
  return createRequest({
    bloodGroup: "A+",
    unitsNeeded: 2,
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779800000001",
    patientName: "Test Patient",
    notes: "private note",
  });
}

function exportCall(code: string, token?: string): Promise<Response> {
  const query = token ? `?closeToken=${encodeURIComponent(token)}` : "";
  return exportData(
    new Request(`http://localhost/api/requests/${code}/export-data${query}`, {
      method: "GET",
    }),
    { params: Promise.resolve({ code }) },
  );
}

function deleteCall(
  code: string,
  token?: string,
  inBody = false,
): Promise<Response> {
  const query = !inBody && token ? `?closeToken=${encodeURIComponent(token)}` : "";
  return deleteData(
    new Request(`http://localhost/api/requests/${code}/data${query}`, {
      method: "DELETE",
      ...(inBody
        ? {
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ closeToken: token ?? "" }),
          }
        : {}),
    }),
    { params: Promise.resolve({ code }) },
  );
}

test("export refuses missing or wrong close token", async () => {
  memResetStore();
  const request = await newRequest();

  const missing = await exportCall(request.shortCode);
  assert.equal(missing.status, 403);
  const missingText = await missing.text();
  assert.doesNotMatch(missingText, /private note/);
  assert.doesNotMatch(missingText, /\+9779800000001/);

  const wrong = await exportCall(request.shortCode, "not-the-token");
  assert.equal(wrong.status, 403);
});

test("export with the correct token omits token hashes", async () => {
  memResetStore();
  const request = await newRequest();

  const res = await exportCall(request.shortCode, request.closeToken);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { data?: Record<string, unknown> };
  assert.ok(body.data);
  assert.equal(body.data.shortCode, request.shortCode);
  assert.equal(body.data.closeTokenHash, undefined);
  assert.equal(body.data.renewTokenHash, undefined);
  assert.equal(body.data.hospitalConfirmationTokenHash, undefined);
});

test("delete refuses missing or wrong close token and keeps the request", async () => {
  memResetStore();
  const request = await newRequest();

  const missing = await deleteCall(request.shortCode);
  assert.equal(missing.status, 403);
  assert.ok(await getRequestByCode(request.shortCode));

  const wrong = await deleteCall(request.shortCode, "not-the-token");
  assert.equal(wrong.status, 403);
  assert.ok(await getRequestByCode(request.shortCode));
});

test("delete with the correct token removes the request and releases stock", async () => {
  memResetStore();
  const bank = await addPendingBloodBank({
    name: "Delete Test Bank",
    district: "Kathmandu",
    city: "Kathmandu",
    address: "Road",
    phone: "+9779800000099",
  });
  await approveBloodBank(bank.id);
  await upsertBloodBankStock({
    bankId: bank.id,
    bloodGroup: "A+",
    unitsAvailable: 5,
  });
  const request = await newRequest();
  await reserveBankStock({
    code: request.shortCode,
    bankId: bank.id,
    bloodGroup: "A+",
    unitsUsed: 2,
  });

  const res = await deleteCall(request.shortCode, request.closeToken, true);
  assert.equal(res.status, 200);
  assert.equal(await getRequestByCode(request.shortCode), null);

  const stock = (await listBloodBankStock()).find((s) => s.bankId === bank.id);
  assert.equal(stock?.unitsAvailable, 5);
  assert.equal(stock?.reservedUnits, 0);
});
