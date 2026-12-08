import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import {
  SIGNATURE_HEADER,
  verifyMetaSignature,
} from "../src/features/whatsapp/signature";

const SECRET = "test-app-secret";
const BODY = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

function sign(body: string, secret = SECRET) {
  return `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
}

test("the header Meta documents is the one we read", () => {
  assert.equal(SIGNATURE_HEADER, "x-hub-signature-256");
});

test("accepts the signature Meta would send", () => {
  assert.equal(verifyMetaSignature(BODY, sign(BODY), SECRET), true);
});

test("rejects a body that changed after it was signed", () => {
  const tampered = BODY.replace('"entry":[]', '"entry":[{"changes":[]}]');
  assert.notEqual(tampered, BODY);
  assert.equal(verifyMetaSignature(tampered, sign(BODY), SECRET), false);
});

test("rejects a signature made with another secret", () => {
  assert.equal(verifyMetaSignature(BODY, sign(BODY, "not-our-secret"), SECRET), false);
});

test("rejects a missing, empty or non-sha256 header", () => {
  assert.equal(verifyMetaSignature(BODY, null, SECRET), false);
  assert.equal(verifyMetaSignature(BODY, "", SECRET), false);
  assert.equal(verifyMetaSignature(BODY, "sha256=", SECRET), false);
  assert.equal(verifyMetaSignature(BODY, "sha1=abcd", SECRET), false);
  assert.equal(
    verifyMetaSignature(BODY, createHmac("sha256", SECRET).update(BODY).digest("hex"), SECRET),
    false,
  );
});

test("rejects a truncated or non-hex digest instead of comparing loosely", () => {
  const full = sign(BODY).slice(0, "sha256=".length + 8);
  assert.equal(verifyMetaSignature(BODY, full, SECRET), false);
  assert.equal(verifyMetaSignature(BODY, "sha256=zzzz", SECRET), false);
});

test("rejects everything when no app secret is configured", () => {
  assert.equal(verifyMetaSignature(BODY, sign(BODY), ""), false);
});
