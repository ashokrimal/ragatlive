import assert from "node:assert/strict";
import test from "node:test";

import {
  clearBotMetrics,
  getBotMetrics,
  recordCommand,
  recordVerificationComplete,
  recordWebhookError,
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
  assert.equal(metrics.recentErrors[0].error, "boom");
  assert.equal(metrics.recentErrors[1].channel, "DISCORD");
  assert.equal(metrics.recentErrors[1].reference, "int-2");
  assert.equal(metrics.recentErrors[1].command, null);
  assert.equal(metrics.recentErrors[1].error, "string error");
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
    error: new Error("timeout"),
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
  assert.ok(payload.includes("help"));
  assert.ok(payload.includes("timeout"));
});
