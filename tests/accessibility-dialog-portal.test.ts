import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

test("accessibility settings dialog renders outside the blurred header", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/AccessibilitySettings.tsx"),
    "utf8",
  );
  assert.match(source, /import \{ createPortal \} from "react-dom";/);
  assert.match(source, /createPortal\(/);
  assert.match(source, /document\.body/);
  assert.match(source, /useDialogFocus<HTMLDivElement>/);
});
