import assert from "node:assert/strict";
import test from "node:test";

import { handleDiscordInteraction } from "../src/features/discord/interactions";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import {
  getDonorByCode,
  getDonorByDiscordId,
  getDonorByTelegramId,
  issuePhoneOtp,
  registerDonor,
} from "../src/server/db";
import { clearBotMetrics, getBotMetrics } from "../src/server/metrics";
import type { Donor } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("registration gives each donor a unique donor ID", async () => {
  clearMemoryStore();

  const first = await registerDonor({
    name: "First Donor",
    bloodGroup: "O+",
    phone: "+9779800000801",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const second = await registerDonor({
    name: "Second Donor",
    bloodGroup: "A+",
    phone: "+9779800000802",
    city: "Kathmandu",
    district: "Kathmandu",
  });

  assert.match(first.donorCode ?? "", /^RL-[A-Z2-9]{6}$/);
  assert.match(second.donorCode ?? "", /^RL-[A-Z2-9]{6}$/);
  assert.notEqual(first.donorCode, second.donorCode);
  assert.equal((await getDonorByCode(first.donorCode!))?.phone, first.phone);
});

test("a donor with no ID gets one when they register again", async () => {
  clearMemoryStore();

  const first = await registerDonor({
    name: "Old Donor",
    bloodGroup: "B+",
    phone: "+9779800000805",
    city: "Butwal",
    district: "Rupandehi",
  });
  const store = (
    globalThis as unknown as { __ragatLiveMemoryDb?: { donors: Donor[] } }
  ).__ragatLiveMemoryDb;
  const row = store?.donors.find((donor) => donor.phone === first.phone);
  assert.ok(row);
  row.donorCode = undefined;

  const again = await registerDonor({
    name: "Old Donor",
    bloodGroup: "B+",
    phone: "+9779800000805",
    city: "Butwal",
    district: "Rupandehi",
  });

  assert.match(again.donorCode ?? "", /^RL-[A-Z2-9]{6}$/);
});

test("a bot reply repairs an old donor with no ID and never prints null", async () => {
  clearMemoryStore();

  const first = await registerDonor({
    name: "Old Telegram Donor",
    bloodGroup: "O+",
    phone: "+9779800000807",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const store = (
    globalThis as unknown as { __ragatLiveMemoryDb?: { donors: Donor[] } }
  ).__ragatLiveMemoryDb;
  const row = store?.donors.find((donor) => donor.phone === first.phone);
  assert.ok(row);
  row.donorCode = undefined;

  const result = await handleIncomingMessage(
    "tg:8804",
    "Register donor O+ Kathmandu 9800000807",
    "https://ragat.live",
  );
  const text = result.replies.join(" ");

  assert.doesNotMatch(text, /null/);
  assert.match(text, /RL-[A-Z2-9]{6}/);
});

test("Telegram LINK does not link without the phone code", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Telegram Donor",
    bloodGroup: "B+",
    phone: "+9779800000803",
    city: "Pokhara",
    district: "Kaski",
  });

  const result = await handleIncomingMessage(
    "tg:8801",
    `LINK ${donor.donorCode}`,
    "https://ragat.live",
  );

  assert.match(result.replies.join(" "), /Phone confirmation is required/);
  assert.doesNotMatch(result.replies.join(" "), /null/);
  assert.equal(await getDonorByTelegramId("8801"), null);
});

test("Telegram LINK connects a chat after the phone code", async () => {
  clearMemoryStore();
  clearBotMetrics();

  const donor = await registerDonor({
    name: "Telegram Donor",
    bloodGroup: "B+",
    phone: "+9779800000806",
    city: "Pokhara",
    district: "Kaski",
  });
  const { code: otp } = await issuePhoneOtp(donor.phone);

  const result = await handleIncomingMessage(
    "tg:8802",
    `LINK ${donor.donorCode} ${otp}`,
    "https://ragat.live",
  );

  assert.match(result.replies.join(" "), /Linked to donor/);
  assert.doesNotMatch(result.replies.join(" "), /null/);
  assert.equal((await getDonorByTelegramId("8802"))?.id, donor.id);
  assert.equal(getBotMetrics().verifications.TELEGRAM, 1);
});

test("Discord /link connects an account after the phone code", async () => {
  clearMemoryStore();
  clearBotMetrics();

  const donor = await registerDonor({
    name: "Discord Donor",
    bloodGroup: "AB+",
    phone: "+9779800000804",
    city: "Butwal",
    district: "Rupandehi",
  });
  const { code: otp } = await issuePhoneOtp(donor.phone);

  const reply = await handleDiscordInteraction(
    {
      id: "interaction-1",
      type: 2,
      data: {
        name: "link",
        options: [
          { name: "donor_id", value: donor.donorCode ?? "" },
          { name: "code", value: otp },
        ],
      },
      user: { id: "discord-8803", username: "donor" },
    },
    "https://ragat.live",
  );

  assert.match(reply, /Linked to donor/);
  assert.equal((await getDonorByDiscordId("discord-8803"))?.id, donor.id);
  // Confirming the phone code completes a Discord verification.
  assert.equal(getBotMetrics().verifications.DISCORD, 1);
});

test("Discord /link with a wrong phone code does not count a verification", async () => {
  clearMemoryStore();
  clearBotMetrics();

  const donor = await registerDonor({
    name: "Discord Donor",
    bloodGroup: "AB+",
    phone: "+9779800000809",
    city: "Butwal",
    district: "Rupandehi",
  });
  const { code: otp } = await issuePhoneOtp(donor.phone);
  const wrong = otp === "000000" ? "111111" : "000000";

  const reply = await handleDiscordInteraction(
    {
      id: "interaction-wrong-code",
      type: 2,
      data: {
        name: "link",
        options: [
          { name: "donor_id", value: donor.donorCode ?? "" },
          { name: "code", value: wrong },
        ],
      },
      user: { id: "discord-8809", username: "donor" },
    },
    "https://ragat.live",
  );

  assert.doesNotMatch(reply, /Linked to donor/);
  assert.equal(await getDonorByDiscordId("discord-8809"), null);
  assert.equal(getBotMetrics().verifications.DISCORD, 0);
});
