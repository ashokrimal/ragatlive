import assert from "node:assert/strict";
import test from "node:test";
import {
  buildContributorReport,
  inferFeatures,
  inferRole,
} from "../src/lib/contributors";

test("inferFeatures maps commit messages to product areas", () => {
  const features = inferFeatures([
    "Wire src/lib/db.ts up to Postgres with the same schema",
    "Add Upstash Redis rate limiting to public writes",
    "Make RagatLive installable as an app",
  ]);

  assert.ok(features.includes("PostgreSQL persistence"));
  assert.ok(features.includes("Rate limiting"));
  assert.ok(features.includes("Installable app"));
  assert.equal(features.includes("Test coverage"), false);
});

test("inferFeatures returns nothing for unrelated messages", () => {
  assert.deepEqual(inferFeatures(["WIP"]), []);
  assert.deepEqual(inferFeatures([]), []);
});

test("inferRole marks the repo owner, bots and commit-share tiers", () => {
  assert.equal(
    inferRole({ login: "ashokrimal", share: 0.1, features: [], isBot: false }),
    "Creator & maintainer",
  );
  assert.equal(
    inferRole({ login: "dependabot[bot]", share: 0.9, features: [], isBot: true }),
    "Automation",
  );
  assert.equal(
    inferRole({ login: "someone", share: 0.62, features: [], isBot: false }),
    "Lead maintainer",
  );
  assert.equal(
    inferRole({ login: "someone", share: 0.2, features: ["Donor network"], isBot: false }),
    "Core contributor",
  );
  assert.equal(
    inferRole({ login: "someone", share: 0.02, features: [], isBot: false }),
    "Contributor",
  );
  assert.equal(
    inferRole({ login: "someone", share: 0.02, features: ["Documentation"], isBot: false }),
    "Documentation contributor",
  );
});

test("buildContributorReport ranks by commits and computes share", () => {
  const report = buildContributorReport(
    [
      { login: "ashokrimal", avatarUrl: "a", htmlUrl: "h", contributions: 80 },
      { login: "helper", avatarUrl: "b", htmlUrl: "h", contributions: 20 },
    ],
    [
      {
        login: "ashokrimal",
        name: "Ashok Rimal",
        message: "Add Postgres persistence",
        date: "2026-01-02T00:00:00Z",
      },
      {
        login: "ashokrimal",
        name: "Ashok Rimal",
        message: "Make the app installable",
        date: "2026-02-03T00:00:00Z",
      },
      {
        login: "helper",
        name: "Helper",
        message: "Improve docs and README",
        date: "2026-03-01T00:00:00Z",
      },
    ],
    new Date("2026-04-01T00:00:00Z"),
  );

  assert.equal(report.available, true);
  assert.equal(report.totalCommits, 100);
  assert.deepEqual(
    report.contributors.map((person) => person.login),
    ["ashokrimal", "helper"],
  );

  const [owner, helper] = report.contributors;
  assert.equal(owner.role, "Creator & maintainer");
  assert.equal(owner.share, 0.8);
  assert.equal(owner.commits, 80);
  assert.equal(owner.firstCommitAt, "2026-01-02T00:00:00Z");
  assert.equal(owner.lastCommitAt, "2026-02-03T00:00:00Z");
  assert.ok(owner.features.includes("PostgreSQL persistence"));
  assert.deepEqual(owner.recentWork, [
    "Make the app installable",
    "Add Postgres persistence",
  ]);
  assert.equal(helper.role, "Documentation contributor");
  assert.equal(helper.share, 0.2);
});

test("contributors outside the commit sample get no invented features", () => {
  const report = buildContributorReport(
    [
      { login: "ashokrimal", avatarUrl: "", htmlUrl: "", contributions: 97 },
      { login: "old-timer", avatarUrl: "", htmlUrl: "", contributions: 3 },
    ],
    [],
    new Date("2026-04-01T00:00:00Z"),
  );

  const oldTimer = report.contributors.find((person) => person.login === "old-timer");
  assert.ok(oldTimer);
  assert.equal(oldTimer.features.length, 0);
  assert.equal(oldTimer.firstCommitAt, null);
  assert.equal(oldTimer.role, "Contributor");
});

test("an empty repository reports itself as unavailable", () => {
  const report = buildContributorReport([], [], new Date("2026-04-01T00:00:00Z"));
  assert.equal(report.available, false);
  assert.equal(report.contributors.length, 0);
  assert.equal(report.totalCommits, 0);
});
