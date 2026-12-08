import assert from "node:assert/strict";
import test from "node:test";

import { dispatchDonorAlerts } from "@/server/alerts";
import { registerDonor } from "../src/server/db";
import {
  donorChannel,
  telegramAlertText,
  telegramChatId,
} from "../src/features/telegram/alerts";
import type { BloodRequest } from "../src/shared/types";

/**
 * A donor who registers through the Telegram bot has `wa_id = "tg:<chat id>"`
 * and a typed phone number. The alert dispatcher has to reach that donor on
 * Telegram, even when no WhatsApp template has been approved.
 */

interface MemoryStore {
  donorAlerts: Array<{ phone: string; channel: string; status: string }>;
}

function memoryStore(): MemoryStore {
  return (
    globalThis as unknown as { __ragatLiveMemoryDb: MemoryStore }
  ).__ragatLiveMemoryDb;
}

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function mockFetch() {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    return new Response(JSON.stringify({ ok: true, result: {} }), { status: 200 });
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
  id: "8f0b1f0e-0000-4000-8000-000000000277",
  shortCode: "R482",
  bloodGroup: "O+",
  unitsNeeded: 2,
  urgency: "CRITICAL",
  patientName: null,
  hospitalName: "Lumbini Provincial Hospital",
  city: "Butwal",
  district: "Rupandehi",
  contactPhone: "+9779800000277",
  requesterWaId: "+9779800000277",
  status: "ACTIVE",
  source: "WEB",
  notes: null,
  createdAt: new Date().toISOString(),
  fulfilledAt: null,
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
};

test("tg: chat ids are recognised, phones are not", () => {
  assert.equal(telegramChatId("tg:555001"), 555001);
  assert.equal(telegramChatId("+9779800022222"), null);
  assert.equal(telegramChatId(null), null);
  assert.equal(donorChannel("tg:555001"), "TELEGRAM");
  assert.equal(donorChannel("+9779800022222"), "WHATSAPP");
});

test("the Telegram alert names the patient's need and links the live page", () => {
  const text = telegramAlertText(request, "https://ragat.live");
  assert.match(text, /O\+ · 2 units needed/);
  assert.match(text, /Lumbini Provincial Hospital, Butwal \(Rupandehi\)/);
  assert.match(text, /https:\/\/ragat\.live\/r\/R482/);
  assert.match(text, /Reply \*YES\*/);
});

test("a Telegram donor is alerted without an approved WhatsApp template", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: undefined,
    WHATSAPP_ACCESS_TOKEN: undefined,
    WHATSAPP_PHONE_NUMBER_ID: undefined,
    TELEGRAM_BOT_TOKEN: "123456:test-token",
  });
  const mocked = mockFetch();

  try {
    await registerDonor({
      name: "Telegram Donor",
      bloodGroup: "O+",
      phone: "+9779800022222",
      city: "Butwal",
      district: "Rupandehi",
      waId: "tg:555001",
    });

    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.sent, 0);
    assert.equal(result.telegramSent, 1);
    assert.equal(result.telegramFailed, 0);
    assert.equal(result.skipped, undefined);

    assert.equal(mocked.calls.length, 1);
    assert.match(
      mocked.calls[0].url,
      /api\.telegram\.org\/bot123456:test-token\/sendMessage/,
    );
    assert.equal(mocked.calls[0].body.chat_id, 555001);
    assert.match(
      String(mocked.calls[0].body.text),
      new RegExp("https://ragat\\.live/r/R482"),
    );

    const alert = memoryStore().donorAlerts[0];
    assert.equal(alert.channel, "TELEGRAM");
    assert.equal(alert.status, "SENT");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});

test("a phone donor still goes out through the WhatsApp template", async () => {
  clearMemoryStore();
  const restoreEnv = withEnv({
    WHATSAPP_ALERT_TEMPLATE: "blood_request",
    WHATSAPP_ACCESS_TOKEN: "test-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    TELEGRAM_BOT_TOKEN: undefined,
  });
  const mocked = mockFetch();

  try {
    await registerDonor({
      name: "Phone Donor",
      bloodGroup: "O+",
      phone: "+9779800033333",
      city: "Butwal",
      district: "Rupandehi",
    });

    const result = await dispatchDonorAlerts(request, "https://ragat.live");

    assert.equal(result.sent, 1);
    assert.equal(result.telegramSent, 0);
    assert.equal(mocked.calls.length, 1);
    assert.match(mocked.calls[0].url, /graph\.facebook\.com/);
    assert.equal(memoryStore().donorAlerts[0].channel, "WHATSAPP");
  } finally {
    mocked.restore();
    restoreEnv();
  }
});
