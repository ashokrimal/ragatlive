import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("the donor form hides alert settings behind a collapsible group", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/DonorForm.tsx"),
    "utf8",
  );

  assert.match(source, /<details/);
  assert.match(source, /t\.donorForm\.alertSettings/);

  const detailsIndex = source.indexOf("<details");
  const alertIndex = source.indexOf("t.donorForm.alertChannelLabel");
  const phoneIndex = source.indexOf("donor-phone");
  const bloodIndex = source.indexOf("BLOOD_GROUPS.map");
  const districtIndex = source.indexOf("donor-district");

  assert.ok(detailsIndex > phoneIndex, "core phone field must come before alert settings");
  assert.ok(detailsIndex > bloodIndex, "blood group must come before alert settings");
  assert.ok(detailsIndex > districtIndex, "district must come before alert settings");
  assert.ok(alertIndex > detailsIndex, "alert channel must sit inside the collapsed group");
});

test("alert settings text exists in both languages", async () => {
  for (const locale of ["en", "ne"]) {
    const source = await readFile(
      path.join(process.cwd(), `src/shared/i18n/locales/${locale}.ts`),
      "utf8",
    );
    assert.match(source, /alertSettings:/);
  }
});