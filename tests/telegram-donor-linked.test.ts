import assert from "node:assert/strict";
import test from "node:test";

import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import { registerDonor, getDonorByPhone } from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("linked Telegram donors can pause and resume without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked TG Donor",
    bloodGroup: "O+",
    phone: "+9779800000911",
    city: "Kathmandu",
    district: "Kathmandu",
    telegramUserId: "tg-linked-1",
    phoneVerified: true,
  });

  const paused = await handleIncomingMessage("tg:tg-linked-1", "PAUSE", "telegram");
  assert.match(paused.replies.join(" "), /paused/i);

  const avail = await handleIncomingMessage("tg:tg-linked-1", "AVAILABLE", "telegram");
  assert.match(avail.replies.join(" "), /available/i);
});

test("linked Telegram donors can record a donation without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked TG Donor",
    bloodGroup: "A+",
    phone: "+9779800000912",
    city: "Pokhara",
    district: "Kaski",
    telegramUserId: "tg-linked-2",
  });

  const result = await handleIncomingMessage("tg:tg-linked-2", "DONATED", "telegram");
  assert.match(result.replies.join(" "), /recorded/i);
});

test("linked Telegram donors can toggle directory visibility without a phone number", async () => {
  clearMemoryStore();
  await registerDonor({
    name: "Linked TG Donor",
    bloodGroup: "B+",
    phone: "+9779800000913",
    city: "Butwal",
    district: "Rupandehi",
    telegramUserId: "tg-linked-3",
    phoneVerified: true,
  });

  const off = await handleIncomingMessage("tg:tg-linked-3", "PUBLIC OFF", "telegram");
  assert.match(off.replies.join(" "), /hidden/i);

  const on = await handleIncomingMessage("tg:tg-linked-3", "PUBLIC ON", "telegram");
  assert.match(on.replies.join(" "), /public/i);
});
