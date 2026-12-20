import assert from "node:assert/strict";
import test from "node:test";

import {
  deleteDonorProof,
  donorHasProof,
  getDonorProof,
  upsertDonorProof,
} from "../src/server/db";
import { validateDonorProof } from "../src/shared/donor-proof";
import { memResetStore } from "../src/server/db/memory";

test("donor proof upload stores privately and can be deleted", async () => {
  memResetStore();
  const data = Buffer.from("fake-png");
  await upsertDonorProof({
    donorId: "donor-1",
    fileName: "report.png",
    mimeType: "image/png",
    sizeBytes: data.length,
    data,
  });
  assert.equal(await donorHasProof("donor-1"), true);
  const proof = await getDonorProof("donor-1");
  assert.equal(proof?.fileName, "report.png");
  assert.equal(proof?.data.toString(), "fake-png");
  assert.equal(await deleteDonorProof("donor-1"), true);
  assert.equal(await donorHasProof("donor-1"), false);
});

test("donor proof validator enforces type and size", () => {
  assert.equal(validateDonorProof("image/png", 1024), null);
  assert.notEqual(validateDonorProof("text/plain", 1024), null);
  assert.notEqual(validateDonorProof("image/png", 1024 * 1024 + 1), null);
  assert.notEqual(validateDonorProof("image/png", 0), null);
});