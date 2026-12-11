import assert from "node:assert/strict";
import test from "node:test";

import { handleDiscordInteraction } from "../src/features/discord/interactions";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import {
  getDonorByCode,
  getDonorByDiscordId,
  getDonorByTelegramId,
  registerDonor,
} from "../src/server/db";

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

test("Telegram LINK connects a chat to an existing donor", async () => {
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

  assert.match(result.replies.join(" "), /Linked to donor/);
  assert.equal((await getDonorByTelegramId("8801"))?.id, donor.id);
});

test("Discord /link connects an account to an existing donor", async () => {
  clearMemoryStore();

  const donor = await registerDonor({
    name: "Discord Donor",
    bloodGroup: "AB+",
    phone: "+9779800000804",
    city: "Butwal",
    district: "Rupandehi",
  });

  const reply = await handleDiscordInteraction(
    {
      id: "interaction-1",
      type: 2,
      data: {
        name: "link",
        options: [{ name: "donor_id", value: donor.donorCode ?? "" }],
      },
      user: { id: "discord-8802", username: "donor" },
    },
    "https://ragat.live",
  );

  assert.match(reply, /Linked to donor/);
  assert.equal((await getDonorByDiscordId("discord-8802"))?.id, donor.id);
});
