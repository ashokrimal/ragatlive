import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import {
  buildContributorReport,
  inferFeatures,
  inferRole,
} from "@/shared/contributors";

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
  assert.deepEqual(
    inferFeatures(["chore(deps): bump next from 16.0.1 to 16.0.2 (#336)"]),
    [],
  );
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
  assert.ok(owner.features.includes("PostgreSQL persistence"));
  assert.ok(owner.features.includes("Installable app"));
  assert.equal(helper.role, "Documentation contributor");
  assert.equal(helper.share, 0.2);
  assert.ok(helper.features.includes("Documentation"));
});

test("the public report never exposes raw commit subjects or a since date", () => {
  const raw = "chore(deps): bump next from 16.0.1 to 16.0.2 (#336)";
  const report = buildContributorReport(
    [{ login: "ashokrimal", avatarUrl: "a", htmlUrl: "h", contributions: 5 }],
    [
      {
        login: "ashokrimal",
        name: "Ashok Rimal",
        message: raw,
        date: "2026-12-01T00:00:00Z",
      },
    ],
    new Date("2026-12-17T00:00:00Z"),
  );

  const person = report.contributors[0];
  assert.ok(person);
  const serialized = JSON.stringify(report);
  assert.equal(serialized.includes(raw), false);
  assert.equal(serialized.includes("bump next"), false);
  assert.equal("recentWork" in person, false);
  assert.equal("firstCommitAt" in person, false);
  assert.equal("lastCommitAt" in person, false);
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
  assert.equal(oldTimer.role, "Early contributor");
});

test("an empty repository reports itself as unavailable", () => {
  const report = buildContributorReport([], [], new Date("2026-04-01T00:00:00Z"));
  assert.equal(report.available, false);
  assert.equal(report.contributors.length, 0);
  assert.equal(report.totalCommits, 0);
});

test("the contributors page shows roles and areas, with no badge or raw subjects", async () => {
  const page = await readFile(
    path.join(process.cwd(), "src/app/contributors/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(page, /Top contributor/);
  assert.doesNotMatch(page, /Recent work/);
  assert.doesNotMatch(page, /recentWork/);
  assert.doesNotMatch(page, /firstCommitAt/);
  assert.doesNotMatch(page, /contributing since/);
  assert.match(page, /person\.role/);
  assert.match(page, /person\.features/);
  assert.match(page, /Areas/);
  assert.doesNotMatch(page, /Contributions predate the recent commit window/);
  assert.doesNotMatch(page, /Start a discussion/);
  assert.doesNotMatch(page, /run `npm install/);
  assert.doesNotMatch(page, /timeZoneName/);
  assert.match(page, /timeZone: "UTC"/);
  assert.match(page, / UTC`/);
  assert.doesNotMatch(page, /`main`/);
  assert.match(page, /px-2\.5 py-3 sm:px-4/);
  assert.match(page, /text-sm[^"]*sm:text-xl/);
});
