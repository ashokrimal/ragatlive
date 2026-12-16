import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("terms do not claim an SMS code is required for every user", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/app/terms-of-service/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(source, /SMS code are the only identity check/);
  assert.match(source, /phone number is\s+required/);
  assert.match(source, /phone\s+code is optional/);
  assert.match(source, /device claim is optional/);
});
