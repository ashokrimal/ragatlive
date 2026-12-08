import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { sendWhatsAppButtons } from "../src/features/whatsapp/client";

const originalFetch = globalThis.fetch;

before(() => {
  process.env.WHATSAPP_ACCESS_TOKEN = "test-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
});

after(() => {
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  globalThis.fetch = originalFetch;
});

test("sendWhatsAppButtons returns false without credentials", async () => {
  const savedToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const savedPhone = process.env.WHATSAPP_PHONE_NUMBER_ID;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;

  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return new Response("{}", { status: 200 });
  };

  const ok = await sendWhatsAppButtons("9779800000001", "Choose", [
    { id: "DONE", title: "Mark Done" },
  ]);
  assert.equal(ok, false);
  assert.equal(called, false);

  process.env.WHATSAPP_ACCESS_TOKEN = savedToken;
  process.env.WHATSAPP_PHONE_NUMBER_ID = savedPhone;
});

test("sendWhatsAppButtons posts an interactive payload and returns true on 200", async () => {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };

  const ok = await sendWhatsAppButtons("9779800000001", "Choose an action", [
    { id: "DONE", title: "Mark Done" },
    { id: "CANCEL", title: "Cancel" },
  ]);

  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  const payload = calls[0].body;
  assert.equal(payload.messaging_product, "whatsapp");
  assert.equal(payload.type, "interactive");
  const interactive = payload.interactive as {
    type: string;
    body: { text: string };
    action: { buttons: Array<{ type: string; reply: { id: string; title: string } }> };
  };
  assert.equal(interactive.type, "button");
  assert.equal(interactive.body.text, "Choose an action");
  assert.equal(interactive.action.buttons.length, 2);
  assert.equal(interactive.action.buttons[0].reply.id, "DONE");
  assert.equal(interactive.action.buttons[1].reply.id, "CANCEL");
});

test("sendWhatsAppButtons returns false when the API rejects the message", async () => {
  globalThis.fetch = async () => new Response("bad", { status: 400 });

  const ok = await sendWhatsAppButtons("9779800000001", "Choose", [
    { id: "DONE", title: "Mark Done" },
  ]);
  assert.equal(ok, false);
});

test("sendWhatsAppButtons truncates long titles to 20 characters", async () => {
  const calls: Array<{ body: Record<string, unknown> }> = [];
  globalThis.fetch = async (_url, init) => {
    calls.push({ body: JSON.parse(String(init?.body)) });
    return new Response("{}", { status: 200 });
  };

  await sendWhatsAppButtons("9779800000001", "Choose", [
    { id: "DONE", title: "This title is far too long for WhatsApp" },
  ]);

  const interactive = (calls[0].body.interactive as {
    action: { buttons: Array<{ reply: { title: string } }> };
  });
  assert.equal(interactive.action.buttons[0].reply.title.length, 20);
});