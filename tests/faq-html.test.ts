import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("the home FAQ keeps every answer in the HTML and hides closed panels", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/HomeFaq.tsx"),
    "utf8",
  );
  assert.match(source, /hidden=\{!isOpen\}/);
  assert.doesNotMatch(source, /\{isOpen && \(/);
  assert.match(source, /\{item\.a\}/);
});
