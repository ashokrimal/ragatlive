import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("page skeletons do not print a Loading string", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/PageSkeletons.tsx"),
    "utf8",
  );
  assert.doesNotMatch(source, /Loading…/);
});