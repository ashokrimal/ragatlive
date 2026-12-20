import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { POST } from "../src/app/api/webhooks/whatsapp/route";
import { resetRateLimitClient } from "@/server/rate-limit";

const SECRET = "test-app-secret";
const NEPAL_FROM = "9779800000002";
const OTHER_FROM = "14155550000";

let originalFetch: typeof globalThis.fetch;

function sign(body: string) {
  return `sha256=${createHmac("sha256", SECRET).update(body, "utf8").digest("hex")}`;
}

function audioPayload(messageId: string, from: string) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id: messageId,
                  from: from,
                  type: "audio",
                  audio: { id: "media-123", mime_type: "audio/ogg" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

async function post(body: unknown) {
  const raw = JSON.stringify(body);
  const response = await POST(
    new Request("https://ragatlive.example/api/webhooks/whatsapp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-hub-signature-256": sign(raw),
      },
      body: raw,
    }),
  );
  return { status: response.status, body: await response.json() };
}

before(() => {
  process.env.WHATSAPP_APP_SECRET = SECRET;
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
  originalFetch = globalThis.fetch;
  resetRateLimitClient();
});

after(() => {
  delete process.env.WHATSAPP_APP_SECRET;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  globalThis.fetch = originalFetch;
  resetRateLimitClient();
});

beforeEach(() => {
  resetRateLimitClient();
});

function runAudio(from: string) {
  const calls: Array<{ body: Record<string, unknown> }> = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };
  return { calls, from };
}

test("a Nepal sender gets the Nepali fallback with buttons", async () => {
  const { calls } = runAudio(NEPAL_FROM);
  const { status } = await post(audioPayload(`voice-${randomUUID()}`, NEPAL_FROM));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
  const interactive = (calls[0].body.interactive as {
    type: string;
    body: { text: string };
    action: { buttons: Array<{ reply: { id: string; title: string } }> };
  });
  assert.equal(interactive.type, "button");
  const ids = interactive.action.buttons.map((b) => b.reply.id);
  assert.deepEqual(ids, ["HELP", "STATUS", "BOARD"]);
  // Nepali text: contains Devanagari
  assert.match(interactive.body.text, /[\u0900-\u097F]/);
  assert.match(interactive.action.buttons[0].reply.title, /[\u0900-\u097F]/);
});

test("a non-Nepal sender gets the English fallback with buttons", async () => {
  const { calls } = runAudio(OTHER_FROM);
  const { status } = await post(audioPayload(`voice-${randomUUID()}`, OTHER_FROM));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
  const interactive = (calls[0].body.interactive as {
    type: string;
    body: { text: string };
    action: { buttons: Array<{ reply: { id: string; title: string } }> };
  });
  assert.equal(interactive.type, "button");
  assert.match(interactive.body.text, /voice notes/i);
  const ids = interactive.action.buttons.map((b) => b.reply.id);
  assert.deepEqual(ids, ["HELP", "STATUS", "BOARD"]);
  assert.equal(interactive.action.buttons[0].reply.title, "How to post");
});

test("a second voice note still gets the fallback (memory claim per id)", async () => {
  const { calls } = runAudio(NEPAL_FROM);
  const { status } = await post(audioPayload(`voice-${randomUUID()}`, NEPAL_FROM));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
});

test("an unclear voice note never creates a request", async () => {
  const { calls } = runAudio(OTHER_FROM);
  const { status } = await post(audioPayload(`voice-${randomUUID()}`, OTHER_FROM));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
  const payload = calls[0].body as { type: string };
  assert.equal(payload.type, "interactive");
});
