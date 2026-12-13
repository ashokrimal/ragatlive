import assert from "node:assert/strict";
import test from "node:test";

import {
  clearBotMetrics,
  getBotMetrics,
  recordCommand,
  recordVerificationComplete,
  recordWebhookError,
  sanitizeBotCommand,
} from "../src/server/metrics";

test("bot metrics count commands and verifications per channel", () => {
  clearBotMetrics();

  recordCommand("TELEGRAM", "start");
  recordCommand("TELEGRAM", "help");
  recordCommand("TELEGRAM", "start");
  recordCommand("DISCORD", "need");
  recordCommand("DISCORD", "need");

  recordVerificationComplete("TELEGRAM");
  recordVerificationComplete("TELEGRAM");
  recordVerificationComplete("DISCORD");

  const metrics = getBotMetrics();
  assert.equal(metrics.commands.TELEGRAM.start, 2);
  assert.equal(metrics.commands.TELEGRAM.help, 1);
  assert.equal(metrics.commands.DISCORD.need, 2);
  assert.equal(metrics.verifications.TELEGRAM, 2);
  assert.equal(metrics.verifications.DISCORD, 1);
});

test("getBotMetrics returns a deep copy that does not leak state", () => {
  clearBotMetrics();
  recordCommand("TELEGRAM", "help");

  const snapshot = getBotMetrics();
  snapshot.commands.TELEGRAM.help = 999;
  snapshot.verifications.TELEGRAM = 999;

  const again = getBotMetrics();
  assert.equal(again.commands.TELEGRAM.help, 1);
  assert.equal(again.verifications.TELEGRAM, 0);
});

test("webhook errors are recorded with channel context and bounded", () => {
  clearBotMetrics();

  recordWebhookError("TELEGRAM", {
    reference: "101",
    command: "start",
    error: new Error("boom"),
  });
  recordWebhookError("DISCORD", {
    reference: "int-2",
    command: null,
    error: "string error",
  });

  const metrics = getBotMetrics();
  assert.equal(metrics.recentErrors.length, 2);
  assert.equal(metrics.recentErrors[0].channel, "TELEGRAM");
  assert.equal(metrics.recentErrors[0].reference, "101");
  assert.equal(metrics.recentErrors[0].command, "start");
  // Only the error name is stored, never the message ("boom").
  assert.equal(metrics.recentErrors[0].error, "Error");
  assert.equal(metrics.recentErrors[1].channel, "DISCORD");
  assert.equal(metrics.recentErrors[1].reference, "int-2");
  assert.equal(metrics.recentErrors[1].command, null);
  // A string error carries no trustworthy name, so it stores the fixed label.
  assert.equal(metrics.recentErrors[1].error, "Error");
  assert.ok(metrics.recentErrors[0].at);
});

test("webhook error ring drops the oldest entries", () => {
  clearBotMetrics();
  for (let i = 0; i < 60; i += 1) {
    recordWebhookError("TELEGRAM", {
      reference: String(i),
      error: new Error(`err-${i}`),
    });
  }
  const metrics = getBotMetrics();
  assert.equal(metrics.recentErrors.length, 50);
  assert.equal(metrics.recentErrors[0].reference, "10");
  assert.equal(metrics.recentErrors[49].reference, "59");
});

test("metrics store no personal data", () => {
  clearBotMetrics();
  recordCommand("TELEGRAM", "help");
  recordVerificationComplete("TELEGRAM");
  recordWebhookError("TELEGRAM", {
    reference: "1",
    error: new TypeError("timeout for +9779812345678"),
  });

  const metrics = getBotMetrics();
  // Exclude the ISO timestamp: its digits can coincidentally contain phone fragments.
  const payload = JSON.stringify({
    commands: metrics.commands,
    verifications: metrics.verifications,
    recentErrors: metrics.recentErrors.map((entry) => ({
      channel: entry.channel,
      reference: entry.reference,
      command: entry.command,
      error: entry.error,
    })),
  });
  assert.equal(payload.includes("98"), false);
  assert.equal(payload.includes("phone"), false);
  assert.equal(payload.includes("user"), false);
  assert.equal(payload.includes("timeout"), false);
  assert.ok(payload.includes("help"));
  // The class name survives; the message (with the number) does not.
  assert.ok(payload.includes("TypeError"));
});

test("error messages are never stored, whatever they contain", () => {
  clearBotMetrics();

  recordWebhookError("TELEGRAM", {
    reference: "call +977 981-234-5678 about RL-ABC123",
    command: "9812345678",
    error: new Error("SELECT * FROM donors WHERE phone = '+9779812345678'"),
  });
  recordWebhookError("DISCORD", {
    reference: "int-9",
    command: "need",
    error: "user text with a phone number 9812345678",
  });

  const [first, second] = getBotMetrics().recentErrors;
  assert.equal(first.error, "Error");
  assert.equal(first.reference, null);
  assert.equal(first.command, null);
  assert.equal(second.error, "Error");
  assert.equal(second.command, "need");

  const payload = JSON.stringify(getBotMetrics().recentErrors);
  assert.equal(payload.includes("9812345678"), false);
  assert.equal(payload.includes("SELECT"), false);
  assert.equal(payload.includes("RL-ABC123"), false);
});

test("unknown commands fold into the other bucket and keys stay capped", () => {
  clearBotMetrics();

  recordCommand("TELEGRAM", "9812345678");
  recordCommand("TELEGRAM", "O+");
  recordCommand("TELEGRAM", "x".repeat(500));
  recordCommand("TELEGRAM", "HELP");
  recordCommand("DISCORD", "someone-typed-this");
  for (let i = 0; i < 200; i += 1) {
    recordCommand("TELEGRAM", `unknown-command-${i}`);
  }

  const metrics = getBotMetrics();
  assert.equal(metrics.commands.TELEGRAM.help, 1);
  assert.equal(metrics.commands.TELEGRAM.other, 203);
  assert.equal(metrics.commands.TELEGRAM["9812345678"], undefined);
  assert.equal(metrics.commands.DISCORD.other, 1);
  assert.ok(Object.keys(metrics.commands.TELEGRAM).length <= 64);
  assert.equal(JSON.stringify(metrics.commands).includes("9812345678"), false);
});

test("sanitizeBotCommand only returns known names or the bucket", () => {
  assert.equal(sanitizeBotCommand("start"), "start");
  assert.equal(sanitizeBotCommand("/start"), "start");
  assert.equal(sanitizeBotCommand("/help@RagatLiveBot"), "help");
  assert.equal(sanitizeBotCommand("DONE"), "done");
  assert.equal(sanitizeBotCommand("done please"), "done");
  assert.equal(sanitizeBotCommand("9812345678"), "other");
  assert.equal(sanitizeBotCommand(""), "other");
  assert.equal(sanitizeBotCommand(undefined), "other");
});
