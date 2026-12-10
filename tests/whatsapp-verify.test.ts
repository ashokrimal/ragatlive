import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isPhoneVerified,
  startWhatsAppVerification,
  verifyWhatsAppToken,
  whatsappVerificationStatus,
} from "../src/server/db";
import { handleWhatsAppVerification } from "../src/features/whatsapp/verify";

test("a WhatsApp token only verifies the number it was issued for", async () => {
  const raw = "9812345681";
  const { token } = await startWhatsAppVerification(raw);

  assert.deepEqual(await verifyWhatsAppToken(token, "9812345682"), {
    ok: false,
    reason: "wrong-phone",
  });
  assert.deepEqual(await verifyWhatsAppToken("not-a-token", raw), {
    ok: false,
    reason: "invalid",
  });

  assert.deepEqual(await verifyWhatsAppToken(token, raw), { ok: true });
  assert.deepEqual(await verifyWhatsAppToken(token, raw), {
    ok: false,
    reason: "used",
  });
});

test("an unknown token has no status", async () => {
  assert.equal(await whatsappVerificationStatus("unknown-token"), null);
});

test("a WhatsApp message marks the sender verified", async () => {
  const raw = "9812345683";
  assert.equal(await isPhoneVerified(raw), false);

  const { token } = await startWhatsAppVerification(raw);
  await handleWhatsAppVerification(raw, token);

  assert.equal(await isPhoneVerified(raw), true);
  assert.deepEqual(await whatsappVerificationStatus(token), {
    verified: true,
    expired: false,
  });
});
