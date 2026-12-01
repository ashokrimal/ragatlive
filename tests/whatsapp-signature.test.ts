import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import testCase from "node:test";
import { verifyWhatsAppSignature } from "../src/lib/whatsapp/signature";

testCase("accepts a valid Meta HMAC over exact raw bytes", () => {
  const body = Buffer.from('{"object":"whatsapp_business_account","entry":[]}');
  const secret = "test-app-secret";
  const digest = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyWhatsAppSignature(body, `sha256=${digest}`, secret), true);
});

testCase("rejects invalid, missing and tampered webhook signatures", () => {
  const body = Buffer.from('{"entry":[]}');
  const secret = "test-app-secret";
  const digest = createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyWhatsAppSignature(body, null, secret), false);
  assert.equal(verifyWhatsAppSignature(body, "sha256=invalid", secret), false);
  assert.equal(verifyWhatsAppSignature(Buffer.from('{"entry":[1]}'), `sha256=${digest}`, secret), false);
});
