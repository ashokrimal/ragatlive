import assert from "node:assert/strict";
import test from "node:test";

import {
  buildDemandForecast,
  PREDICTIVE_ALERT_CAPS,
  PREDICTIVE_CLAIM_STALE_MINUTES,
  type DemandHistoryPoint,
} from "../src/shared/demand-forecast";
import {
  claimPredictiveAlerts,
  getDonorByPhone,
  getPredictiveAlertMetrics,
  listLatestDemandForecasts,
  listPredictiveCandidates,
  markPredictiveAlert,
  recordPredictiveResponse,
  registerDonor,
  saveDemandForecasts,
  updateDonorAlertPreferences,
  type SavedDemandForecast,
} from "../src/server/db";
import {
  predictiveConfig,
  predictiveLang,
  predictiveMessage,
  runDemandForecastJob,
  type PredictiveSenders,
} from "../src/server/alerts/predictive";
import { GET as predictiveCron } from "../src/app/api/cron/predictive-alerts/route";
import { handleIncomingMessage } from "../src/features/whatsapp/handlers";
import type { BloodGroup, BloodRequest } from "../src/shared/types";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

type Store = {
  requests: BloodRequest[];
  predictiveAlerts: Array<{
    createdAt: string;
    status: string;
    donorResponse: string | null;
  }>;
};

function store(): Store {
  return (
    globalThis as unknown as { __ragatLiveMemoryDb: Store }
  ).__ragatLiveMemoryDb;
}

const DAY = 86_400_000;

function history(
  district: string,
  bloodGroup: BloodGroup,
  now: number,
  daysAgoList: number[],
): DemandHistoryPoint[] {
  return daysAgoList.map((daysAgo) => ({
    district,
    bloodGroup,
    unitsNeeded: 2,
    createdAt: new Date(now - daysAgo * DAY).toISOString(),
  }));
}

function every(days: number, from: number, to: number): number[] {
  const out: number[] = [];
  for (let d = from; d <= to; d += days) out.push(d);
  return out;
}

// Kathmandu O+: a sparse history (1 request every 10 days for 180 days)
// plus a surge of 16 requests in the last week.
function spikingHistory(now: number): DemandHistoryPoint[] {
  return [
    ...history("Kathmandu", "O+", now, every(10, 10, 170)),
    ...history("Kathmandu", "O+", now, [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 7, 7]),
  ];
}

function forecastFixture(
  overrides: Partial<SavedDemandForecast> = {},
): SavedDemandForecast {
  return {
    id: "forecast-1",
    district: "Kathmandu",
    bloodGroup: "O+",
    predictedRequests: 5,
    predictedUnits: 10,
    baselineRequestsPerWeek: 1,
    recentRequestsPerWeek: 4,
    seasonalFactor: 1,
    spikeRatio: 2,
    isSpike: true,
    sampleSize: 30,
    confidence: "HIGH",
    horizonDays: 7,
    generatedAt: new Date().toISOString(),
    ...overrides,
  };
}

test("demand forecast flags a surging district/blood group as a spike", () => {
  const now = Date.UTC(2026, 0, 12, 12);
  const forecasts = buildDemandForecast(spikingHistory(now), { now });
  const cell = forecasts.find(
    (f) => f.district === "Kathmandu" && f.bloodGroup === "O+",
  );
  assert.ok(cell, "expected a Kathmandu O+ forecast");
  assert.equal(cell.isSpike, true);
  assert.ok(cell.predictedRequests >= 3, `predicted ${cell.predictedRequests}`);
  assert.ok(cell.spikeRatio >= 1.5, `ratio ${cell.spikeRatio}`);
  assert.ok(cell.recentRequestsPerWeek > cell.baselineRequestsPerWeek);
});

test("demand forecast does not flag steady demand, and thin cells stay LOW", () => {
  const now = Date.UTC(2026, 0, 12, 12);
  const forecasts = buildDemandForecast(
    [
      // Rupandehi A+: a steady 2 requests a week for six months.
      ...history("Rupandehi", "A+", now, every(3, 2, 179)),
      // Bhaktapur B-: almost no history.
      ...history("Bhaktapur", "B-", now, [3, 40]),
    ],
    { now },
  );
  const steady = forecasts.find((f) => f.district === "Rupandehi");
  assert.ok(steady);
  assert.equal(steady.isSpike, false);

  const thin = forecasts.find((f) => f.district === "Bhaktapur");
  assert.ok(thin);
  assert.equal(thin.confidence, "LOW");
  assert.equal(thin.isSpike, false);
});

test("forecast snapshots persist and the latest snapshot wins per cell", async () => {
  clearMemoryStore();
  const now = Date.now();
  const [first] = buildDemandForecast(spikingHistory(now), { now });
  const saved = await saveDemandForecasts([first]);
  assert.ok(saved[0].id);

  const [second] = buildDemandForecast(spikingHistory(now), {
    now: now + DAY,
  });
  await saveDemandForecasts([second]);

  const latest = await listLatestDemandForecasts();
  assert.equal(latest.length, 1);
  assert.equal(latest[0].generatedAt, second.generatedAt);
  assert.equal(latest[0].isSpike, true);
});

test("predictive opt-in defaults off and can be toggled", async () => {
  clearMemoryStore();
  const plain = await registerDonor({
    name: "Default Donor",
    bloodGroup: "O-",
    phone: "+9779800000801",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  assert.equal(plain.predictiveOptIn ?? false, false);

  const updated = await updateDonorAlertPreferences(plain.phone, {
    predictiveOptIn: true,
  });
  assert.equal(updated?.predictiveOptIn, true);
  assert.equal((await getDonorByPhone(plain.phone))?.predictiveOptIn, true);

  const off = await updateDonorAlertPreferences(plain.phone, {
    predictiveOptIn: false,
  });
  assert.equal(off?.predictiveOptIn, false);
});

test("candidates require opt-in, compatibility, district, availability and cooldown", async () => {
  clearMemoryStore();
  const now = Date.now();
  const forecast = forecastFixture();

  const eligible = await registerDonor({
    name: "Eligible O-",
    bloodGroup: "O-",
    phone: "+9779800000802",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000802",
    predictiveOptIn: true,
  });
  assert.equal(eligible.predictiveOptIn, true);

  await registerDonor({
    name: "Not Opted In",
    bloodGroup: "O-",
    phone: "+9779800000803",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000803",
  });
  const paused = await registerDonor({
    name: "Paused",
    bloodGroup: "O+",
    phone: "+9779800000804",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000804",
    predictiveOptIn: true,
  });
  await updateDonorAlertPreferences(paused.phone, { isAvailable: false });

  await registerDonor({
    name: "In Cooldown",
    bloodGroup: "O+",
    phone: "+9779800000805",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000805",
    predictiveOptIn: true,
    lastDonatedAt: new Date(now - 10 * DAY).toISOString(),
  });
  await registerDonor({
    name: "Wrong Group",
    bloodGroup: "AB+",
    phone: "+9779800000806",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000806",
    predictiveOptIn: true,
  });
  const crossDistrict = await registerDonor({
    name: "Alerts To Kathmandu",
    bloodGroup: "O+",
    phone: "+9779800000807",
    city: "Lalitpur",
    district: "Lalitpur",
    waId: "tg:807001",
    predictiveOptIn: true,
  });
  await updateDonorAlertPreferences(crossDistrict.phone, {
    alertDistricts: ["Kathmandu"],
  });

  const candidates = await listPredictiveCandidates(
    forecast,
    25,
    PREDICTIVE_ALERT_CAPS,
    now,
  );
  assert.deepEqual(
    candidates.map((c) => c.phone).sort(),
    ["+9779800000802", "+9779800000807"],
  );
  assert.deepEqual(
    candidates.map((c) => c.channel).sort(),
    ["TELEGRAM", "WHATSAPP"],
  );
});

test("frequency caps block re-alerts inside the interval and window", async () => {
  clearMemoryStore();
  const now = Date.now();
  const donor = await registerDonor({
    name: "Capped Donor",
    bloodGroup: "O-",
    phone: "+9779800000808",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000808",
    predictiveOptIn: true,
  });
  const forecast = forecastFixture({ id: "forecast-caps-1" });

  const claimed = await claimPredictiveAlerts(forecast, [
    { phone: donor.phone, channel: "WHATSAPP" },
  ]);
  assert.equal(claimed.length, 1);
  await markPredictiveAlert(forecast.id, donor.phone, "WHATSAPP", true);

  // Same snapshot, and a fresh snapshot the same day: both are capped.
  assert.deepEqual(
    await listPredictiveCandidates(forecast, 25, PREDICTIVE_ALERT_CAPS, now),
    [],
  );
  const nextSnapshot = forecastFixture({ id: "forecast-caps-2" });
  assert.deepEqual(
    await listPredictiveCandidates(
      nextSnapshot,
      25,
      PREDICTIVE_ALERT_CAPS,
      now,
    ),
    [],
  );

  // 15 days later the 14-day interval has passed and the donor is eligible
  // again under the default cap of 2 per 30 days...
  store().predictiveAlerts[0].createdAt = new Date(
    now - 15 * DAY,
  ).toISOString();
  const afterInterval = await listPredictiveCandidates(
    nextSnapshot,
    25,
    PREDICTIVE_ALERT_CAPS,
    now,
  );
  assert.equal(afterInterval.length, 1);

  // ...but not under a stricter cap of 1 per 30 days.
  assert.deepEqual(
    await listPredictiveCandidates(
      nextSnapshot,
      25,
      { minIntervalDays: 14, maxPerWindow: 1, windowDays: 30 },
      now,
    ),
    [],
  );
});

test("metrics convert predictive alerts into offer rates without NaN", async () => {
  clearMemoryStore();
  assert.deepEqual(await getPredictiveAlertMetrics(), {
    sent: 0,
    failed: 0,
    offered: 0,
    declined: 0,
    responded: 0,
    conversionRate: 0,
    responseRate: 0,
    byDistrictBloodGroup: [],
  });

  const forecast = forecastFixture({ id: "forecast-metrics" });
  await claimPredictiveAlerts(forecast, [
    { phone: "+9779800000809", channel: "WHATSAPP" },
    { phone: "+9779800000810", channel: "TELEGRAM" },
  ]);
  await markPredictiveAlert(
    forecast.id,
    "+9779800000809",
    "WHATSAPP",
    true,
  );
  await markPredictiveAlert(
    forecast.id,
    "+9779800000810",
    "TELEGRAM",
    false,
    "rejected",
  );

  assert.equal(
    await recordPredictiveResponse("+9779800000809", "OFFERED"),
    true,
  );
  assert.equal(
    await recordPredictiveResponse("+9779800000999", "OFFERED"),
    false,
  );

  const metrics = await getPredictiveAlertMetrics();
  assert.equal(metrics.sent, 1);
  assert.equal(metrics.failed, 1);
  assert.equal(metrics.offered, 1);
  assert.equal(metrics.conversionRate, 1);
  assert.deepEqual(metrics.byDistrictBloodGroup, [
    {
      district: "Kathmandu",
      bloodGroup: "O+",
      sent: 1,
      offered: 1,
      declined: 0,
      conversionRate: 1,
    },
  ]);
});

test("a claimed alert stays PENDING until the transport accepts it", async () => {
  clearMemoryStore();
  const forecast = forecastFixture({ id: "forecast-pending" });
  const phone = "+9779800000820";

  await claimPredictiveAlerts(forecast, [{ phone, channel: "WHATSAPP" }]);
  assert.equal(store().predictiveAlerts[0].status, "PENDING");
  assert.equal((await getPredictiveAlertMetrics()).sent, 0);

  await markPredictiveAlert(forecast.id, phone, "WHATSAPP", true);
  assert.equal(store().predictiveAlerts[0].status, "SENT");
  assert.equal((await getPredictiveAlertMetrics()).sent, 1);
});

test("a FAILED or stale PENDING claim can be retried for the same forecast, a SENT one cannot", async () => {
  clearMemoryStore();
  const now = Date.now();
  const donor = await registerDonor({
    name: "Retry Donor",
    bloodGroup: "O-",
    phone: "+9779800000841",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "+9779800000841",
    predictiveOptIn: true,
  });
  const forecast = forecastFixture({ id: "forecast-retry" });

  assert.equal(
    (await claimPredictiveAlerts(forecast, [
      { phone: donor.phone, channel: "WHATSAPP" },
    ])).length,
    1,
  );
  // A fresh PENDING claim is still in flight: no double claim.
  assert.deepEqual(
    await claimPredictiveAlerts(forecast, [
      { phone: donor.phone, channel: "WHATSAPP" },
    ]),
    [],
  );

  // A failed send stays eligible for the same forecast and can be reclaimed.
  await markPredictiveAlert(forecast.id, donor.phone, "WHATSAPP", false, "boom");
  assert.equal(
    (await listPredictiveCandidates(forecast, 25, PREDICTIVE_ALERT_CAPS, now))
      .length,
    1,
  );
  assert.equal(
    (await claimPredictiveAlerts(forecast, [
      { phone: donor.phone, channel: "WHATSAPP" },
    ])).length,
    1,
  );
  assert.equal(store().predictiveAlerts[0].status, "PENDING");

  // A crashed sender leaves PENDING behind; once stale it can be reclaimed.
  store().predictiveAlerts[0].createdAt = new Date(
    now - (PREDICTIVE_CLAIM_STALE_MINUTES + 1) * 60_000,
  ).toISOString();
  assert.equal(
    (await claimPredictiveAlerts(forecast, [
      { phone: donor.phone, channel: "WHATSAPP" },
    ])).length,
    1,
  );

  // Once SENT, the same forecast never claims or lists the donor again.
  await markPredictiveAlert(forecast.id, donor.phone, "WHATSAPP", true);
  assert.deepEqual(
    await claimPredictiveAlerts(forecast, [
      { phone: donor.phone, channel: "WHATSAPP" },
    ]),
    [],
  );
  assert.deepEqual(
    await listPredictiveCandidates(forecast, 25, PREDICTIVE_ALERT_CAPS, now),
    [],
  );
  const metrics = await getPredictiveAlertMetrics();
  assert.equal(metrics.sent, 1);
  assert.equal(metrics.failed, 0);
});

test("a Nepali YES to a predictive alert gets the Nepali dictionary reply", async () => {
  clearMemoryStore();
  const donor = await registerDonor({
    name: "Nepali Predictive",
    bloodGroup: "O-",
    phone: "+9779800000845",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "tg:845001",
    telegramUserId: "845001",
    predictiveOptIn: true,
  });
  const forecast = forecastFixture({ id: "forecast-ne-reply" });
  await claimPredictiveAlerts(forecast, [
    { phone: donor.phone, channel: "TELEGRAM" },
  ]);
  await markPredictiveAlert(forecast.id, donor.phone, "TELEGRAM", true);

  const reply = await handleIncomingMessage(
    "tg:845001",
    "म सक्छु",
    "https://ragat.live",
  );
  assert.match(reply.replies.join(" "), /धन्यवाद/);
  assert.doesNotMatch(reply.replies.join(" "), /Thank you/);
  assert.equal((await getPredictiveAlertMetrics()).offered, 1);
});

test("the per-forecast cap limits messages, not donors", async () => {
  clearMemoryStore();
  const now = Date.now();
  const forecast = forecastFixture({ id: "forecast-limit" });
  for (let i = 0; i < 2; i += 1) {
    const phone = `+977980000083${i}`;
    await registerDonor({
      name: `Multi Channel ${i}`,
      bloodGroup: "O-",
      phone,
      city: "Kathmandu",
      district: "Kathmandu",
      waId: phone,
      telegramUserId: `83${i}`,
      discordUserId: `83${i}`,
      predictiveOptIn: true,
    });
  }

  // Two donors on three transports each is six messages before the cap.
  const uncapped = await listPredictiveCandidates(
    forecast,
    25,
    PREDICTIVE_ALERT_CAPS,
    now,
  );
  assert.equal(uncapped.length, 6);

  const capped = await listPredictiveCandidates(
    forecast,
    4,
    PREDICTIVE_ALERT_CAPS,
    now,
  );
  assert.equal(capped.length, 4);
});

test("a YES/NO only attaches to a recent SENT alert without a response", async () => {
  clearMemoryStore();
  const forecast = forecastFixture({ id: "forecast-response" });
  const phone = "+9779800000840";

  await claimPredictiveAlerts(forecast, [{ phone, channel: "WHATSAPP" }]);
  // A claim that was never sent is not answerable.
  assert.equal(await recordPredictiveResponse(phone, "OFFERED"), false);

  await markPredictiveAlert(forecast.id, phone, "WHATSAPP", true);
  assert.equal(await recordPredictiveResponse(phone, "OFFERED"), true);
  // A recorded response is never overwritten.
  assert.equal(await recordPredictiveResponse(phone, "DECLINED"), false);

  // Outside the response window.
  store().predictiveAlerts[0].createdAt = new Date(
    Date.now() - 8 * DAY,
  ).toISOString();
  store().predictiveAlerts[0].donorResponse = null;
  assert.equal(await recordPredictiveResponse(phone, "DECLINED"), false);

  // A failed send is not answerable.
  store().predictiveAlerts[0].createdAt = new Date().toISOString();
  store().predictiveAlerts[0].status = "FAILED";
  assert.equal(await recordPredictiveResponse(phone, "DECLINED"), false);
});

test("the forecast job pre-alerts opted-in donors once and measures responses", async () => {
  clearMemoryStore();
  const now = Date.now();

  // Seed historical requests straight into the memory store with backdated
  // timestamps (the job aggregates created_at, which createRequest sets).
  await registerDonor({
    name: "Seed Donor",
    bloodGroup: "O-",
    phone: "+9779800000811",
    city: "Kathmandu",
    district: "Kathmandu",
  });
  const seed = store();
  const seedRequests: BloodRequest[] = spikingHistory(now).map(
    (point, index) => ({
      id: `seed-${index}`,
      shortCode: `SEED${index}`,
      bloodGroup: point.bloodGroup,
      unitsNeeded: point.unitsNeeded,
      urgency: "URGENT",
      patientName: null,
      hospitalName: "Bir Hospital",
      city: "Kathmandu",
      district: point.district,
      contactPhone: "+9779800000899",
      requesterWaId: "+9779800000899",
      status: "ACTIVE",
      source: "WEB",
      notes: null,
      createdAt: point.createdAt,
      fulfilledAt: null,
      expiresAt: new Date(now + DAY).toISOString(),
    }),
  );
  seed.requests.push(...seedRequests);

  const telegramDonor = await registerDonor({
    name: "Telegram Predictive",
    bloodGroup: "O-",
    phone: "+9779800000812",
    city: "Kathmandu",
    district: "Kathmandu",
    waId: "tg:812001",
    telegramUserId: "812001",
    predictiveOptIn: true,
  });

  const sentTo: string[] = [];
  const senders: PredictiveSenders = {
    sendTelegram: async (candidate) => {
      sentTo.push(candidate.phone);
      return true;
    },
    sendDiscord: async () => false,
    sendWhatsApp: async () => false,
  };

  const first = await runDemandForecastJob("https://ragat.live", {
    now,
    senders,
  });
  assert.ok(first.forecasts >= 1);
  assert.equal(first.spikes, 1);
  assert.equal(first.sent, 1);
  assert.deepEqual(sentTo, [telegramDonor.phone]);

  // A second run the same day is capped: nobody is messaged twice.
  const second = await runDemandForecastJob("https://ragat.live", {
    now,
    senders,
  });
  assert.equal(second.sent, 0);
  assert.deepEqual(sentTo, [telegramDonor.phone]);

  // A YES reply on Telegram records the response against the predictive
  // alert (there is no single request to attach it to).
  const reply = await handleIncomingMessage(
    "tg:812001",
    "YES",
    "https://ragat.live",
  );
  assert.match(reply.replies.join(" "), /Thank you/);
  const metrics = await getPredictiveAlertMetrics();
  assert.equal(metrics.sent, 1);
  assert.equal(metrics.offered, 1);
  assert.equal(metrics.conversionRate, 1);
});

test("predictive Telegram/Discord message comes from the dictionaries in the config language", () => {
  const forecast = forecastFixture();
  const origin = "https://ragat.live";

  // Default (English) keeps the original wording, singular included.
  assert.match(
    predictiveMessage(forecast, origin),
    /RagatLive heads-up: high demand for O\+ blood is expected in Kathmandu this week \(about 5 requests forecast\)\./,
  );
  assert.match(
    predictiveMessage(
      forecastFixture({ predictedRequests: 1 }),
      origin,
      "en",
    ),
    /about 1 request forecast/,
  );
  assert.equal(predictiveLang("en_US"), "en");
  assert.equal(predictiveLang("xx"), "en");

  // Nepali, selected from the existing predictive config language.
  const saved = process.env.WHATSAPP_PREDICTIVE_TEMPLATE_LANG;
  process.env.WHATSAPP_PREDICTIVE_TEMPLATE_LANG = "ne";
  try {
    const config = predictiveConfig();
    assert.equal(config.language, "ne");
    assert.equal(predictiveLang(config.language), "ne");
    assert.equal(predictiveLang("ne-NP"), "ne");

    const nepali = predictiveMessage(forecast, origin, config.language);
    assert.match(nepali, /RagatLive सूचना:/);
    assert.match(nepali, /Kathmandu/);
    assert.match(nepali, /O\+/);
    assert.match(nepali, /५|5/);
    // The availability link and the YES/NO reply prompt stay actionable.
    assert.match(nepali, /https:\/\/ragat\.live\/donors/);
    assert.match(nepali, /YES/);
    assert.match(nepali, /NO/);
    assert.doesNotMatch(nepali, /heads-up|high demand|check your availability/);
    assert.doesNotMatch(nepali, /\{\w+\}/);
  } finally {
    if (saved !== undefined) {
      process.env.WHATSAPP_PREDICTIVE_TEMPLATE_LANG = saved;
    } else {
      delete process.env.WHATSAPP_PREDICTIVE_TEMPLATE_LANG;
    }
  }
});

test("the predictive cron fails closed without CRON_SECRET", async () => {
  const saved = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  try {
    const response = await predictiveCron(
      new Request("https://ragat.live/api/cron/predictive-alerts", {
        headers: { authorization: "Bearer anything" },
      }),
    );
    assert.equal(response.status, 503);
  } finally {
    if (saved !== undefined) process.env.CRON_SECRET = saved;
  }
});
