import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getRequestByCode,
  issueHospitalConfirmation,
  confirmHospitalRequest,
  revokeHospitalConfirmation,
  isHospitalConfirmed,
  getHospitalConfirmation,
  setRequestStatus,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function seedRequest() {
  return createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000099",
    requesterWaId: "+9779800000099",
    source: "WEB",
  });
}

test("issue returns a token and marks the request pending", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode);
  assert.ok(issued);
  assert.ok(issued!.token.length >= 32);
  const info = await getHospitalConfirmation(request.shortCode);
  assert.equal(info.pending, true);
  assert.equal(info.confirmed, false);
});

test("confirm with the token marks the request confirmed and is single-use", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode);
  assert.ok(issued);

  const ok = await confirmHospitalRequest(
    request.shortCode,
    issued!.token,
    "Dr. Sharma",
    "Consultant",
  );
  assert.equal(ok, true);

  const info = await getHospitalConfirmation(request.shortCode);
  assert.equal(info.confirmed, true);
  assert.equal(info.confirmedByName, "Dr. Sharma");
  assert.equal(info.confirmedByRole, "Consultant");
  assert.equal(info.pending, false);

  const replay = await confirmHospitalRequest(
    request.shortCode,
    issued!.token,
    "Dr. Sharma",
    "Consultant",
  );
  assert.equal(replay, false, "the same link must not work twice");
  assert.equal(await isHospitalConfirmed(request.shortCode), true);
});

test("an expired or wrong token does not confirm", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  await issueHospitalConfirmation(request.shortCode);
  assert.equal(
    await confirmHospitalRequest(request.shortCode, "wrong-token", "Dr. X", "Nurse"),
    false,
  );
});

test("revoking invalidates the link", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode);
  assert.ok(issued);
  await revokeHospitalConfirmation(request.shortCode);
  assert.equal(
    await confirmHospitalRequest(request.shortCode, issued!.token, "Dr. X", "Nurse"),
    false,
  );
});

test("issue fails for a non-active request", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  await (await import("../src/server/db")).setRequestStatus(request.shortCode, "CANCELLED");
  assert.equal(await issueHospitalConfirmation(request.shortCode), null);
});
test("an expired token does not confirm", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode, 0);
  assert.ok(issued);
  assert.equal(
    await confirmHospitalRequest(request.shortCode, issued!.token, "Dr. X", "Nurse"),
    false,
  );
});

test("issue fails for a missing request", async () => {
  clearMemoryStore();
  assert.equal(await issueHospitalConfirmation("NOPE99"), null);
});

test("confirm is rejected once the request is closed", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode);
  assert.ok(issued);
  await setRequestStatus(request.shortCode, "CANCELLED");
  assert.equal(
    await confirmHospitalRequest(request.shortCode, issued!.token, "Dr. X", "Nurse"),
    false,
  );
  assert.equal(await isHospitalConfirmed(request.shortCode), false);
});


test("confirmation mark clears when the request closes", async () => {
  clearMemoryStore();
  const request = await seedRequest();
  const issued = await issueHospitalConfirmation(request.shortCode);
  assert.ok(issued);
  assert.equal(
    await confirmHospitalRequest(request.shortCode, issued!.token, "Dr. Sharma", "Consultant"),
    true,
  );
  assert.equal(await isHospitalConfirmed(request.shortCode), true);
  await setRequestStatus(request.shortCode, "FULFILLED");
  assert.equal(await isHospitalConfirmed(request.shortCode), false);
  const info = await getHospitalConfirmation(request.shortCode);
  assert.equal(info.confirmed, false);
  assert.equal(info.confirmedAt, null);
});
