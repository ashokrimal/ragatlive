import assert from "node:assert/strict";
import test from "node:test";

import { GET } from "../src/app/api/health/route";
import {
  clearBotMetrics,
  recordCommand,
  recordVerificationComplete,
  recordWebhookError,
} from "../src/server/metrics";

const REPORTS_SECRET = "test-reports-secret";
const CRON_SECRET = "test-cron-secret";

interface HealthBody {
  checks: {
    bot?: {
      commands?: Record<string, Record<string, number>>;
      verifications?: Record<string, number>;
      recentErrors?: Array<{ error: string }>;
      recentErrorCount?: number;
    };
  };
}

async function healthBody(url: string, headers?: Record<string, string>) {
  const response = await GET(new Request(url, { headers }));
  const text = await response.text();
  return { status: response.status, text, body: JSON.parse(text) as HealthBody };
}

test("public health response hides detailed bot metrics", async () => {
  const previousReports = process.env.REPORTS_SECRET;
  const previousCron = process.env.CRON_SECRET;
  const previousTelegram = process.env.TELEGRAM_BOT_TOKEN;
  process.env.REPORTS_SECRET = REPORTS_SECRET;
  process.env.CRON_SECRET = CRON_SECRET;
  delete process.env.TELEGRAM_BOT_TOKEN;
  try {
    clearBotMetrics();
    recordCommand("TELEGRAM", "help");
    recordVerificationComplete("DISCORD");
    recordWebhookError("TELEGRAM", {
      reference: "42",
      command: "help",
      error: new TypeError("failed for +9779812345678"),
    });

    const { body, text } = await healthBody("https://ragatlive.test/api/health");

    assert.equal(body.checks.bot?.commands, undefined);
    assert.equal(body.checks.bot?.recentErrors, undefined);
    assert.equal(body.checks.bot?.recentErrorCount, 1);
    assert.equal(body.checks.bot?.verifications?.TELEGRAM, 0);
    assert.equal(body.checks.bot?.verifications?.DISCORD, 1);
    assert.equal(body.checks.bot?.verifications?.WHATSAPP, 0);
    // Neither the error detail nor anything from its message leaks publicly.
    assert.equal(text.includes("TypeError"), false);
    assert.equal(text.includes("9812345678"), false);
  } finally {
    restoreEnv("REPORTS_SECRET", previousReports);
    restoreEnv("CRON_SECRET", previousCron);
    restoreEnv("TELEGRAM_BOT_TOKEN", previousTelegram);
  }
});

test("health response includes detailed bot metrics for the admin secret", async () => {
  const previousReports = process.env.REPORTS_SECRET;
  const previousCron = process.env.CRON_SECRET;
  const previousTelegram = process.env.TELEGRAM_BOT_TOKEN;
  process.env.REPORTS_SECRET = REPORTS_SECRET;
  process.env.CRON_SECRET = CRON_SECRET;
  delete process.env.TELEGRAM_BOT_TOKEN;
  try {
    clearBotMetrics();
    recordCommand("TELEGRAM", "help");
    recordVerificationComplete("DISCORD");
    recordWebhookError("TELEGRAM", {
      reference: "42",
      command: "help",
      error: new TypeError("failed for +9779812345678"),
    });

    const bearer = await healthBody("https://ragatlive.test/api/health", {
      authorization: `Bearer ${REPORTS_SECRET}`,
    });
    assert.equal(bearer.body.checks.bot?.commands?.TELEGRAM.help, 1);
    assert.equal(bearer.body.checks.bot?.verifications?.TELEGRAM, 0);
    assert.equal(bearer.body.checks.bot?.verifications?.DISCORD, 1);
    assert.equal(bearer.body.checks.bot?.verifications?.WHATSAPP, 0);
    assert.equal(bearer.body.checks.bot?.recentErrors?.length, 1);
    // Even for an operator the stored label is only the error name.
    assert.equal(bearer.body.checks.bot?.recentErrors?.[0].error, "TypeError");
    assert.equal(bearer.text.includes("9812345678"), false);

    // The `?token=` form no longer grants detailed metrics: a secret must
    // travel in the Authorization header, never in a query string.
    const token = await healthBody(
      `https://ragatlive.test/api/health?token=${CRON_SECRET}`,
    );
    assert.equal(token.body.checks.bot?.commands, undefined);
    assert.equal(token.body.checks.bot?.recentErrors, undefined);
    assert.equal(token.body.checks.bot?.recentErrorCount, 1);

    // A wrong secret gets the public aggregate only.
    const wrong = await healthBody("https://ragatlive.test/api/health", {
      authorization: "Bearer not-the-secret",
    });
    assert.equal(wrong.body.checks.bot?.commands, undefined);
    assert.equal(wrong.body.checks.bot?.recentErrors, undefined);
  } finally {
    restoreEnv("REPORTS_SECRET", previousReports);
    restoreEnv("CRON_SECRET", previousCron);
    restoreEnv("TELEGRAM_BOT_TOKEN", previousTelegram);
  }
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
