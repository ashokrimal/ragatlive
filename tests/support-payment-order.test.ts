import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function readSupport(): Promise<string> {
  return readFile(
    path.join(process.cwd(), "src/components/SupportPageClient.tsx"),
    "utf8",
  );
}

test("the direct Nepal QR method comes before GitHub Sponsors and Ko-fi", async () => {
  const source = await readSupport();
  const directIndex = source.indexOf("Direct sponsor: Nepal bank and wallets");
  const donateIndex = source.indexOf("{/* Donate */}");

  assert.ok(directIndex > 0, "direct sponsor section not found");
  assert.ok(donateIndex > 0, "donate section not found");
  assert.ok(directIndex < donateIndex, "direct sponsor section is after the card section");
});

test("the direct section keeps the Recommended label", async () => {
  const source = await readSupport();
  const directStart = source.indexOf("Direct sponsor: Nepal bank and wallets");
  const donateStart = source.indexOf("{/* Donate */}");
  const directBlock = source.slice(directStart, donateStart);
  assert.match(directBlock, /s\.recommended/);
  assert.match(directBlock, /id="ways-to-give"/);
  assert.match(directBlock, /id="direct-sponsor"/);
});
