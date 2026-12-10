import assert from "node:assert/strict";
import test from "node:test";

import { dispatchDonorAlerts } from "@/server/alerts";
import { registerDonor } from "../src/server/db";
import type { BloodRequest } from "../src/shared/types";

interface MemoryStore {
  donorAlerts: Array<{ phone: string; channel: string; status: string }>;
}

function memoryStore(): MemoryStore {
  return (globalThis as unknown as { __ragatLiveMemoryDb: MemoryStore })
    .__ragatLiveMemoryDb;
}

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockFetch() {
  const calls: Array<{ url: string }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown) => {
    calls.push({ url: String(url) });
    return new Response(JSON.stringify({ ok: true, result: {}, id: "dm-channel" }), {
      status: 200,
    });
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function withEnv(vars: Record<string, string | undefined>) {
  const saved = { ...process.env };
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    process.env = saved;
  };
}

const request: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000299",
  shortCode: "R499",
  bloodGroup: "O+",
  unitsNeeded: 1,
  urgency: "URGENT",
  patientName: null,
  hospitalName: "Lumbini Provincial Hospital",
  city: "Butwal",
  district: "Rupandehi",
  contactPhone: "+9779800000299",
  requesterWaId: "+9779800000299",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("a donor linked to Telegram and Discord is alerted on both when no preference is set", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
    DISCORD_BOT_TOKEN: "discord-test-token",
  });
  const mocked = mockFetch();

  try {
    await registerDonor({
      name: "Multi Donor",
      bloodGroup: "O+",
      phone: "+9779800000999",
      city: "Butwal",
      district: "Rupandehi",
      waId: "tg:555001",
      discordUserId: "discord-user-9",
    });

    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.telegramSent, 1);
    assert.equal(result.discordSent, 1);
    assert.equal(result.sent, 0);
    assert.equal(result.failed, 0);

    const channels = memoryStore().donorAlerts.map((alert) => alert.channel).sort();
    assert.deepEqual(channels, ["DISCORD", "TELEGRAM"]);

    const urls = mocked.calls.map((call) => call.url);
    assert.ok(urls.some((url) => url.includes("api.telegram.org")));
    assert.ok(urls.some((url) => url.includes("discord.com")));
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("a donor with a Discord preference is alerted on Discord only", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
    DISCORD_BOT_TOKEN: "discord-test-token",
  });
  const mocked = mockFetch();

  try {
    await registerDonor({
      name: "Discord Only Donor",
      bloodGroup: "O+",
      phone: "+9779800000998",
      city: "Butwal",
      district: "Rupandehi",
      waId: "tg:555002",
      discordUserId: "discord-user-8",
      alertPlatform: "DISCORD",
    });

    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.discordSent, 1);
    assert.equal(result.telegramSent, 0);
    assert.equal(memoryStore().donorAlerts.length, 1);
    assert.equal(memoryStore().donorAlerts[0].channel, "DISCORD");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});