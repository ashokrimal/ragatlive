import assert from "node:assert/strict";
import test from "node:test";

import {
  TIER_BANDS,
  TIER_MINIMUMS,
  tierForAmount,
  type SupporterTier,
} from "../src/data/supporters";
import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

test("the tier bands cover every amount once, lowest first", () => {
  assert.equal(TIER_BANDS.length, 4);
  assert.deepEqual(
    TIER_BANDS.map((band) => band.tier),
    ["seed", "friend", "patron", "champion"],
  );
  assert.equal(TIER_BANDS[0].min, 0);
  for (let i = 1; i < TIER_BANDS.length; i++) {
    const previous = TIER_BANDS[i - 1];
    assert.equal(TIER_BANDS[i].min, (previous.max ?? 0) + 1);
  }
  assert.equal(TIER_BANDS[TIER_BANDS.length - 1].max, null);
});

test("the tier bands match the badge rule at every edge", () => {
  for (const band of TIER_BANDS) {
    // The first rupee in the band picks this tier.
    assert.equal(
      tierForAmount(band.min),
      band.tier,
      `${band.tier} should start at ${band.min}`,
    );
    if (band.max !== null) {
      // The last rupee in the band still picks this tier.
      assert.equal(
        tierForAmount(band.max),
        band.tier,
        `${band.tier} should end at ${band.max}`,
      );
      // The next rupee picks a different tier.
      assert.notEqual(tierForAmount(band.max + 1), band.tier);
    }
  }
  // No amount or an amount under the first step is Seed.
  assert.equal(tierForAmount(null), "seed");
  assert.equal(tierForAmount(undefined), "seed");
  assert.equal(tierForAmount(0), "seed");
  assert.equal(tierForAmount(499), "seed");
  assert.equal(tierForAmount(500), "friend");
  assert.equal(tierForAmount(1999), "friend");
  assert.equal(tierForAmount(2000), "patron");
  assert.equal(tierForAmount(4999), "patron");
  assert.equal(tierForAmount(5000), "champion");
  assert.equal(tierForAmount(1_000_000), "champion");
});

test("the bands come from the minimums, not a second list", () => {
  const ascending = [...TIER_MINIMUMS].sort((a, b) => a.min - b.min);
  assert.deepEqual(
    TIER_BANDS.slice(1).map((band) => ({ tier: band.tier, min: band.min })),
    ascending,
  );
});

test("every tier has label and band text in English and Nepali", () => {
  const tiers: SupporterTier[] = ["seed", "friend", "patron", "champion"];
  const labels = {
    seed: "tierSeed",
    friend: "tierFriend",
    patron: "tierPatron",
    champion: "tierChampion",
  } as const;
  for (const dict of [en.support, ne.support]) {
    const text = dict as Record<string, unknown>;
    assert.equal(typeof text.tiersTitle, "string");
    assert.equal(typeof text.tiersNote, "string");
    assert.match(String(text.tierSeedBand ?? ""), /\{max\}/);
    assert.match(String(text.tierBandRange ?? ""), /\{min\}/);
    assert.match(String(text.tierBandRange ?? ""), /\{max\}/);
    assert.match(String(text.tierBandFrom ?? ""), /\{min\}/);
    for (const tier of tiers) {
      assert.equal(typeof text[labels[tier]], "string");
    }
  }
});
