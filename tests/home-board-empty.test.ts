import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { SCHEMA_SQL } from "../src/server/db/schema";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the home page defaults to the active tab, even when no request is active", async () => {
  const page = await read("src/app/page.tsx");
  assert.match(page, /listRequests\(\{ status: "active"/);
  assert.doesNotMatch(page, /activeRequests > 0 \? "active" : "all"/);

  const board = await read("src/components/LiveBoard.tsx");
  assert.match(board, /useState<BoardTab>\("active"\)/);
});

test("the board shows an honest empty state with a blood bank action", async () => {
  const board = await read("src/components/LiveBoard.tsx");

  // The board header keeps one eyebrow and does not repeat the hero stats.
  assert.match(board, /t\.board\.liveAcrossNepal/);
  assert.doesNotMatch(board, /t\.board\.quietEyebrow/);
  assert.doesNotMatch(board, /t\.board\.stats/);

  // The active empty state links to the blood bank directory.
  assert.match(board, /t\.board\.callBloodBank/);
  assert.match(board, /href="\/blood-banks"/);
  assert.match(board, /t\.board\.emptyActiveTitle/);
  assert.match(board, /t\.board\.emptyActiveBody/);

  // No hard-coded English actions in the empty state.
  assert.doesNotMatch(board, />\s*Become a donor\s*</);
  assert.doesNotMatch(board, />\s*Find a blood bank\s*</);

  // The All tab count matches the rows the Showing line counts, and every
  // status tab (including cancelled) has a count so they add up to All.
  assert.match(board, /t\.board\.tabAll, \{ n: activeCount \+ closedCount \}/);
  assert.match(board, /t\.board\.tabCancelled, \{ n: cancelledCount \}/);
});

test("the hero caption no longer repeats the empty state or a post button", async () => {
  const sections = await read("src/components/HomeSections.tsx");
  assert.match(sections, /t\.home\.heroCaption/);
  assert.doesNotMatch(sections, /t\.home\.heroCaptionQuiet/);
  assert.doesNotMatch(sections, /t\.home\.heroCaptionCta/);
});

test("old seed requests are deleted by a migration", async () => {
  const seedRows: Array<[string, string]> = [
    ["R441", "+9779807788990"],
    ["R455", "+9779840011223"],
    ["R461", "+9779845678901"],
    ["R469", "+9779812233445"],
    ["R474", "+9779857112233"],
    ["R482", "+9779841234567"],
    ["R488", "+9779861122334"],
    ["R496", "+9779812345678"],
    ["R503", "+9779801122334"],
    ["R517", "+9779856012345"],
  ];
  for (const [code, phone] of seedRows) {
    assert.ok(
      SCHEMA_SQL.includes(`('${code}', '${phone}')`),
      `missing seed cleanup for ${code}`,
    );
  }
  assert.match(SCHEMA_SQL, /DELETE FROM blood_requests/);
});
