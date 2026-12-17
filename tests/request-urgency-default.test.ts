import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { requestInputSchema } from "../src/features/requests/schema";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the request form does not start on Urgent", async () => {
  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /urgency: "NORMAL"/);
  assert.doesNotMatch(form, /urgency: "URGENT"/);
});

test("a request without an explicit urgency defaults to Planned", () => {
  const parsed = requestInputSchema.parse({
    bloodGroup: "O+",
    unitsNeeded: 1,
    hospitalName: "Some Hospital",
    district: "Kathmandu",
    contactPhone: "9800000801",
  });
  assert.equal(parsed.urgency, "NORMAL");
  assert.equal(parsed.component, "WHOLE_BLOOD");
});

test("the preview uses the chosen urgency", async () => {
  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /urgencyInfo\[form\.urgency\]\.label/);
});
