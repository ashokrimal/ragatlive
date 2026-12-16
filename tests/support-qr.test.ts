import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("the QR image shows from the first paint and the placeholder shows only on failure", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/SupportPageClient.tsx"),
    "utf8",
  );
  const start = source.indexOf("function QrImage(");
  const end = source.indexOf("const SUGGESTED_AMOUNTS", start);
  const qr = source.slice(start, end);
  assert.ok(start > 0 && end > start, "QrImage not found");
  assert.doesNotMatch(qr, /useState<"loading" \| "ok" \| "error">/);
  assert.match(qr, /useState\(!src\)/);
  assert.match(qr, /if \(failed\)/);
  assert.match(qr, /if \(el\.naturalWidth === 0\) setFailed\(true\)/);
  assert.match(qr, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.doesNotMatch(qr, /className="hidden"/);
});
