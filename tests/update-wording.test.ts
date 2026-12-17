import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

function updateCopy(): string {
  const en = localeSources.en;
  return [
    en.board?.autoRefresh,
    en.home?.heroBody,
    en.home?.step2Body,
    en.home?.step3Body,
    en.requestStatus?.updatesAutomatically,
  ].join("\n");
}

function updateCopyNe(): string {
  const ne = localeSources.ne;
  return [
    ne.board?.autoRefresh,
    ne.home?.heroBody,
    ne.home?.step2Body,
    ne.home?.step3Body,
    ne.requestStatus?.updatesAutomatically,
  ].join("\n");
}

test("the board says updates arrive automatically, with no exact second", () => {
  assert.equal(localeSources.en.board?.autoRefresh, "Updates automatically");
  assert.equal(localeSources.ne.board?.autoRefresh, "आफैँ अपडेट हुन्छ");
  const en = updateCopy();
  assert.doesNotMatch(en, /\b10s\b|\b5s\b|every 10|every 5/i);
  assert.doesNotMatch(en, /updates live|real-time/i);
  assert.match(en, /updates automatically/i);
});

test("the English hero and status copy use the same update wording", () => {
  const en = localeSources.en;
  assert.match(String(en.home?.heroBody), /updates automatically/i);
  assert.match(String(en.home?.step2Body), /updates automatically/i);
  assert.match(String(en.home?.step3Body), /updates automatically/i);
  assert.equal(en.requestStatus?.updatesAutomatically, "This page updates automatically.");
});

test("the Nepali hero and status copy use the same update wording", () => {
  const ne = localeSources.ne;
  assert.match(String(ne.home?.heroBody), /आफैँ अपडेट/);
  assert.match(String(ne.home?.step2Body), /आफैँ अपडेट/);
  assert.match(String(ne.home?.step3Body), /आफैँ अपडेट/);
  assert.equal(ne.requestStatus?.updatesAutomatically, "यो पृष्ठ आफैँ अपडेट हुन्छ।");
  assert.doesNotMatch(updateCopyNe(), /लाइभ/);
});

test("the status page uses the dictionary update line, not hard-coded live copy", async () => {
  const status = await readFile(
    path.join(process.cwd(), "src/components/RequestStatusView.tsx"),
    "utf8",
  );
  assert.match(status, /t\.requestStatus\.updatesAutomatically/);
  assert.match(status, /t\.requestStatus\.closedReadOnly/);
  assert.doesNotMatch(status, /This page updates live/);
  assert.doesNotMatch(status, /updates live as the status changes/);
});

test("the board label comes from the dictionary and polling stays at 10 seconds", async () => {
  const board = await readFile(
    path.join(process.cwd(), "src/components/LiveBoard.tsx"),
    "utf8",
  );
  assert.match(board, /\{t\.board\.autoRefresh\}/);
  assert.match(board, /setInterval\(\(\) => \{[\s\S]*?10_000\)/);
});
