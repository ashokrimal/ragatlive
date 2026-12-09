import assert from "node:assert/strict";
import test from "node:test";

import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

import {
  buildDonorCertificate,
  certificateName,
  hasDevanagari,
} from "../src/server/certificate";

const DONOR = {
  id: "12345678-abcd-4ef0-9000-000000000000",
  bloodGroup: "O+",
  city: "Butwal",
  district: "Rupandehi",
  donationCount: 2,
  lastDonatedAt: "2026-01-15T00:00:00.000Z",
};

async function extractText(bytes: Uint8Array): Promise<string> {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  const doc = await task.promise;
  const page = await doc.getPage(1);
  const content = await page.getTextContent();
  const text = content.items
    .map((item) => ("str" in item ? item.str : ""))
    .join(" ");
  await task.destroy();
  return text;
}

function raw(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

test("detects Devanagari text", () => {
  assert.equal(hasDevanagari("सीता शर्मा"), true);
  assert.equal(hasDevanagari("Sita Sharma"), false);
  assert.equal(hasDevanagari("Sita सीता"), true);
  assert.equal(hasDevanagari(""), false);
});

test("keeps the name as written and falls back only when it is empty", () => {
  assert.equal(certificateName("  सीता शर्मा  "), "सीता शर्मा");
  assert.equal(certificateName("Sita Sharma"), "Sita Sharma");
  assert.equal(certificateName("   "), "Volunteer donor");
  assert.equal(certificateName(null), "Volunteer donor");
});

test("prints a Devanagari donor name with an embedded font", async () => {
  const bytes = await buildDonorCertificate({ ...DONOR, name: "सीता शर्मा" });
  const text = await extractText(bytes);

  assert.ok(text.includes("सीता"), `name missing from PDF text: ${text}`);
  for (const character of "शर्मा") {
    assert.ok(
      text.includes(character),
      `missing ${character} from PDF text: ${text}`,
    );
  }
  assert.ok(
    !text.includes("Volunteer donor"),
    "Devanagari name was replaced by the fallback",
  );
  // Standard Helvetica cannot encode these code points, so the text only
  // exists when the embedded Devanagari font was used.
});

test("prints a Devanagari place name", async () => {
  const bytes = await buildDonorCertificate({
    ...DONOR,
    name: "सीता शर्मा",
    city: "बुटवल",
    district: "रूपन्देही",
  });
  const text = await extractText(bytes);
  assert.ok(text.includes("बुटवल"), `place missing from PDF text: ${text}`);
  assert.ok(text.includes("रूपन्देही"), `district missing from PDF text: ${text}`);
});

test("keeps a Latin name on Helvetica and does not embed the extra font", async () => {
  const bytes = await buildDonorCertificate({ ...DONOR, name: "Sita Sharma" });
  const text = await extractText(bytes);

  assert.ok(text.includes("Sita Sharma"));
  assert.ok(
    !raw(bytes).includes("NotoSansDevanagari"),
    "Latin-only certificate should not embed the Devanagari font",
  );
});

test("uses the safe label when the name is empty", async () => {
  const bytes = await buildDonorCertificate({ ...DONOR, name: "" });
  const text = await extractText(bytes);
  assert.ok(text.includes("Volunteer donor"));
});
