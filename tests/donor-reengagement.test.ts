import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  getDonorByPhone,
  registerDonor,
  type ReengagementCandidate,
} from "../src/server/db";
import {
  DONOR_REENGAGEMENT,
  isDueForReengagement,
} from "../src/server/donor-freshness";
import {
  reengagementMessage,
  runDonorReengagement,
  type ReengagementSenders,
} from "../src/server/alerts/reengagement";
import { GET as donorRefreshCron } from "../src/app/api/cron/donor-refresh/route";
import type { Donor } from "../src/shared/types";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 0, 15, 12, 0, 0);

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

function isoDaysAgo(days: number, now = NOW): string {
  return new Date(now - days * DAY).toISOString();
}

function store() {
  return (
    globalThis as unknown as { __ragatLiveMemoryDb: { donors: Donor[] } }
  ).__ragatLiveMemoryDb;
}

function donorFixture(overrides: Partial<Donor> = {}): Donor {
  return {
    id: "donor-test",
    name: "Re-engage Donor",
    bloodGroup: "O+",
    phone: "+9779800000901",
    waId: "+9779800000901",
    email: null,
    emailOptIn: false,
    whatsappOptIn: true,
    city: "Kathmandu",
    district: "Kathmandu",
    isAvailable: true,
    lastDonatedAt: null,
    createdAt: isoDaysAgo(120),
    lastConfirmedAt: isoDaysAgo(DONOR_REENGAGEMENT.afterDays + 5),
    ...overrides,
  };
}

test("re-engagement is due after a long gap and past cooldown", () => {
  assert.equal(isDueForReengagement(donorFixture(), NOW), true);
  assert.equal(
    isDueForReengagement(
      donorFixture({ lastDonatedAt: isoDaysAgo(120) }),
      NOW,
    ),
    true,
  );
});

test("re-engagement skips paused alerts, quiet hours, cooldown, recent reminders and stale donors", () => {
  assert.equal(
    isDueForReengagement(donorFixture({ alertsPaused: true }), NOW),
    false,
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({ lastDonatedAt: isoDaysAgo(20) }),
      NOW,
    ),
    false,
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({ lastConfirmedAt: isoDaysAgo(10) }),
      NOW,
    ),
    false,
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({ reengagementSentAt: isoDaysAgo(10) }),
      NOW,
    ),
    false,
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({ lastConfirmedAt: isoDaysAgo(190) }),
      NOW,
    ),
    false,
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({
        quietHoursStart: 11,
        quietHoursEnd: 13,
      }),
      NOW,
    ),
    false,
    "12:00 UTC is inside quiet hours",
  );
  assert.equal(
    isDueForReengagement(
      donorFixture({ isAvailable: false }),
      NOW,
    ),
    false,
  );
});

test("the sweep sends one reminder to due donors and respects opt-out and quiet hours", async () => {
  clearMemoryStore();
  const duePhone = "+9779800000911";
  const due = await registerDonor({
    name: "Due WhatsApp Donor",
    bloodGroup: "O+",
    phone: duePhone,
    city: "Kathmandu",
    district: "Kathmandu",
    waId: duePhone,
    lastDonatedAt: isoDaysAgo(120),
  });

  const cooldownPhone = "+9779800000912";
  await registerDonor({
    name: "Cooldown Donor",
    bloodGroup: "O+",
    phone: cooldownPhone,
    city: "Kathmandu",
    district: "Kathmandu",
    waId: cooldownPhone,
    lastDonatedAt: isoDaysAgo(20),
  });

  const quietPhone = "+9779800000913";
  await registerDonor({
    name: "Quiet Donor",
    bloodGroup: "O+",
    phone: quietPhone,
    city: "Kathmandu",
    district: "Kathmandu",
    waId: quietPhone,
  });

  const pausedPhone = "+9779800000914";
  await registerDonor({
    name: "Paused Donor",
    bloodGroup: "O+",
    phone: pausedPhone,
    city: "Kathmandu",
    district: "Kathmandu",
    waId: pausedPhone,
    alertsPaused: true,
  });

  const multiPhone = "+9779800000915";
  await registerDonor({
    name: "Multi Channel Donor",
    bloodGroup: "O+",
    phone: multiPhone,
    city: "Kathmandu",
    district: "Kathmandu",
    waId: multiPhone,
    telegramUserId: "915001",
    discordUserId: "discord-915",
  });

  for (const donor of store().donors) {
    donor.createdAt = isoDaysAgo(120);
    donor.lastConfirmedAt = isoDaysAgo(65);
  }
  const quiet = store().donors.find((d) => d.phone === quietPhone)!;
  quiet.quietHoursStart = 11;
  quiet.quietHoursEnd = 13;

  const sentTo: string[] = [];
  const senders: ReengagementSenders = {
    sendWhatsApp: async (candidate: ReengagementCandidate) => {
      sentTo.push(`WHATSAPP:${candidate.phone}`);
      return true;
    },
    sendTelegram: async (candidate: ReengagementCandidate) => {
      sentTo.push(`TELEGRAM:${candidate.phone}`);
      return true;
    },
    sendDiscord: async (candidate: ReengagementCandidate) => {
      sentTo.push(`DISCORD:${candidate.phone}`);
      return true;
    },
  };

  const result = await runDonorReengagement("https://ragat.live", {
    now: NOW,
    senders,
  });

  assert.equal(result.candidates, 2);
  assert.equal(result.sent, 2);
  assert.deepEqual(sentTo.sort(), [
    `WHATSAPP:${duePhone}`,
    `WHATSAPP:${multiPhone}`,
  ]);
  assert.equal(
    (await getDonorByPhone(duePhone))?.reengagementSentAt,
    new Date(NOW).toISOString(),
  );
  assert.equal(
    (await getDonorByPhone(cooldownPhone))?.reengagementSentAt ?? null,
    null,
  );
  assert.equal(
    (await getDonorByPhone(quietPhone))?.reengagementSentAt ?? null,
    null,
  );
  assert.equal(
    (await getDonorByPhone(pausedPhone))?.reengagementSentAt ?? null,
    null,
  );
  assert.ok(due.id);

  // A second run in the same repeat window sends nobody.
  const second = await runDonorReengagement("https://ragat.live", {
    now: NOW + DAY,
    senders,
  });
  assert.equal(second.sent, 0);
});

test("re-engagement message uses the donor page link and dictionaries", () => {
  assert.match(
    reengagementMessage("https://ragat.live"),
    /https:\/\/ragat\.live\/donor/,
  );
  assert.match(reengagementMessage("https://ragat.live", "ne"), /RagatLive/);
  assert.match(reengagementMessage("https://ragat.live", "ne"), /donor/);
});

test("donor refresh cron fails closed without CRON_SECRET and documents the route", async () => {
  const saved = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  try {
    const response = await donorRefreshCron(
      new Request("https://ragat.live/api/cron/donor-refresh", {
        headers: { authorization: "Bearer anything" },
      }),
    );
    assert.equal(response.status, 503);
  } finally {
    if (saved !== undefined) process.env.CRON_SECRET = saved;
  }

  const docs = await readFile(path.join(process.cwd(), "DEVELOPERS.md"), "utf8");
  assert.match(docs, /\/api\/cron\/donor-refresh/);
  assert.match(docs, /re-engagement/i);
  assert.match(docs, /WHATSAPP_REENGAGEMENT_TEMPLATE/);
});
