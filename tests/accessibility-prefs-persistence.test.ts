import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

test("accessibility preferences load from storage before defaults are saved", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/AccessibilityProvider.tsx"),
    "utf8",
  );
  const readIndex = source.indexOf("localStorage.getItem(STORAGE_KEY)");
  const writeIndex = source.indexOf("localStorage.setItem(STORAGE_KEY");
  assert.ok(readIndex > 0, "provider must read saved preferences");
  assert.ok(writeIndex > readIndex, "provider must read before writing preferences");
  assert.match(source, /const \[loaded, setLoaded\] = useState\(false\)/);
  assert.match(source, /setLoaded\(true\)/);
  assert.match(source, /if \(!loaded\) return;/);
  assert.match(source, /\[loaded, prefs\]/);
  assert.match(source, /root\.classList\.toggle\("high-contrast", prefs\.highContrast\)/);
});
