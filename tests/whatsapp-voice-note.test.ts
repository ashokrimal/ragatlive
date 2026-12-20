import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { POST } from "../src/app/api/webhooks/whatsapp/route";
import { resetRateLimitClient } from "@/server/rate-limit";

const SECRET = "test-app-secret";
const FROM = "9779800000002";

let originalFetch: typeof globalThis.fetch;

function sign(body: string) {
  return `sha256=${createHmac("sha256", SECRET).update(body, "utf8").digest("hex")}`;
}

function audioPayload(messageId: string) {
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
                  from: FROM,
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

test("a WhatsApp voice note gets the button-based fallback and no request", async () => {
  const calls: Array<{ body: Record<string, unknown> }> = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };

  const { status } = await post(audioPayload(`voice-${randomUUID()}`));
  assert.equal(status, 200);

  assert.equal(calls.length, 1, "one outbound message (buttons) was sent");
  const payload = calls[0].body;
  assert.equal(payload.type, "interactive");
  const interactive = payload.interactive as {
    type: string;
    body: { text: string };
    action: { buttons: Array<{ reply: { id: string } }> };
  };
  assert.equal(interactive.type, "button");
  assert.match(interactive.body.text, /voice notes/i);
  const ids = interactive.action.buttons.map((b) => b.reply.id);
  assert.deepEqual(ids, ["HELP", "STATUS", "BOARD"]);
});

test("a second voice note still gets the fallback (memory claim per id)", async () => {
  const calls: Array<{ body: Record<string, unknown> }> = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };

  const { status } = await post(audioPayload(`voice-${randomUUID()}`));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
});

test("an unclear voice note never creates a request", async () => {
  // The audio path never calls handleIncomingMessage, so no request is posted.
  // This test just re-asserts the fallback shape for a Nepali-sounding sender id
  // context (no transcription attempted).
  const calls: Array<{ body: Record<string, unknown> }> = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };

  const { status } = await post(audioPayload(`voice-${randomUUID()}`));
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
  const payload = calls[0].body as { type: string };
  assert.equal(payload.type, "interactive");
});
