import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
  DEFAULT_LANG,
  LANGUAGES,
  completeDictionary,
  dictionaries,
  fill,
  isLang,
  localeSources,
  pendingTranslationKeys,
  relativeTime,
  translateServerMessage,
  type Dict,
  type Lang,
} from "../src/shared/i18n";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

function flattenStrings(value: unknown, prefix = ""): Array<[string, string]> {
  if (typeof value === "string") return [[prefix, value]];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenStrings(child, prefix ? `${prefix}.${key}` : key),
  );
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

const codes = LANGUAGES.map((language) => language.code);

test("the language registry is valid", () => {
  assert.equal(new Set(codes).size, codes.length, "language codes are unique");
  assert.ok(codes.includes(DEFAULT_LANG), "default language is registered");
  for (const language of LANGUAGES) {
    assert.match(language.code, /^[a-z]{2,3}$/);
    assert.ok(language.label.length > 0);
    assert.ok(language.nativeLabel.length > 0);
    assert.ok(language.dir === "ltr" || language.dir === "rtl");
  }
});

test("isLang accepts only registered codes", () => {
  for (const code of codes) assert.equal(isLang(code), true);
  assert.equal(isLang("xx"), false);
  assert.equal(isLang(""), false);
});

test("every registered language has a dictionary", () => {
  for (const code of codes) {
    assert.ok(dictionaries[code as Lang], `missing dictionary for ${code}`);
  }
});

test("a language never adds keys that English does not have", () => {
  const expected = new Set(flattenKeys(localeSources.en));
  for (const code of codes) {
    if (code === "en") continue;
    for (const key of flattenKeys(localeSources[code as Lang])) {
      assert.ok(expected.has(key), `${code}.${key} is not in English`);
    }
  }
});

test("a partial dictionary fills missing keys from English", () => {
  const full = completeDictionary({
    common: { languageLabel: "भाषा" },
    faq: { items: [{ q: "नेपाली प्रश्न" }] },
  });
  assert.equal(full.common.languageLabel, "भाषा");
  assert.equal(full.common.required, dictionaries.en.common.required);
  assert.equal(full.donorForm.phone, dictionaries.en.donorForm.phone);
  assert.equal(full.faq.items.length, dictionaries.en.faq.items.length);
  assert.equal(full.faq.items[1].q, dictionaries.en.faq.items[1].q);
});

test("missing translations fall back to English", () => {
  for (const code of codes) {
    if (code === "en") continue;
    const english = new Map(flattenStrings(localeSources.en));
    const merged = new Map(flattenStrings(dictionaries[code as Lang]));
    for (const key of pendingTranslationKeys(code as Lang)) {
      assert.equal(merged.get(key), english.get(key), `${code}.${key} did not fall back`);
    }
  }
});

test("empty translated strings are reported as pending", () => {
  const pending = new Set(pendingTranslationKeys("ne"));
  for (const [key, value] of flattenStrings(localeSources.ne)) {
    if (!value.trim()) assert.ok(pending.has(key), `ne.${key} is empty but not pending`);
  }
});

test("placeholders match English in every language", () => {
  const english = new Map(flattenStrings(localeSources.en));
  for (const code of codes) {
    for (const [key, value] of flattenStrings(localeSources[code as Lang])) {
      const source = english.get(key);
      if (!source) continue;
      assert.deepEqual(
        placeholders(value),
        placeholders(source),
        `${code}.${key} placeholders differ`,
      );
    }
  }
});

test("relativeTime uses the dictionary and leaves no placeholder", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  const cases = [
    "2026-01-01T11:59:30Z",
    "2026-01-01T11:30:00Z",
    "2026-01-01T09:00:00Z",
    "2025-12-30T12:00:00Z",
  ];
  for (const code of codes) {
    for (const iso of cases) {
      const text = relativeTime(code as Lang, iso, now);
      assert.ok(text.length > 0);
      assert.doesNotMatch(text, /\{\w+\}/);
    }
  }
});

test("fill replaces known placeholders and keeps unknown ones", () => {
  assert.equal(fill("{n} min ago", { n: 5 }), "5 min ago");
  assert.equal(fill("{n} of {total}", { n: 1 }), "1 of {total}");
});

test("server messages are translated for Nepali and passed through otherwise", () => {
  const message = "Choose a valid blood group.";
  assert.equal(
    translateServerMessage("ne", message),
    "मान्य रक्त समूह छान्नुहोस्।",
  );
  assert.equal(
    translateServerMessage("ne", "Choose valid weekly schedule windows."),
    "मान्य साप्ताहिक समय तालिका छान्नुहोस्।",
  );
  assert.equal(translateServerMessage("en", message), message);
  assert.equal(translateServerMessage("en", "Unknown error"), "Unknown error");
});

test("request and donor forms do not embed English OTP text", async () => {
  const sources = await Promise.all(
    ["RequestForm.tsx", "DonorForm.tsx"].map((file) =>
      readFile(join(process.cwd(), "src", "components", file), "utf8"),
    ),
  );
  const banned = [
    "Phone verified",
    "Verify this phone (optional)",
    "Verify this phone (required)",
    "Enter the 6-digit code.",
    "Verification failed.",
    "6-digit code",
    "Resend",
    "Verifying…",
    "Sending…",
  ];
  for (const [index, source] of sources.entries()) {
    for (const phrase of banned) {
      assert.equal(
        source.includes(phrase),
        false,
        `${["RequestForm", "DonorForm"][index]} still has "${phrase}"`,
      );
    }
  }
});

test("public status, blood bank, certificate and donor pages do not embed English text", async () => {
  const files = [
    "src/components/RequestStatusView.tsx",
    "src/components/BloodBankDirectory.tsx",
    "src/components/CertificatePreview.tsx",
    "src/components/DonorDirectoryView.tsx",
  ];
  const sources = await Promise.all(
    files.map((file) => readFile(join(process.cwd(), file), "utf8")),
  );
  const banned = [
    "Your request is live.",
    "Blood still needed",
    "Contact number hidden",
    "I can donate",
    "Manage request",
    "Add a blood bank",
    "No match.",
    "Near me",
    "Your donation certificate",
    "Preview PDF",
    "Donors who chose to be seen.",
    "No public donors yet.",
  ];
  for (const [index, source] of sources.entries()) {
    for (const phrase of banned) {
      assert.equal(
        source.includes(phrase),
        false,
        `${files[index]} still has "${phrase}"`,
      );
    }
  }
});

test("admin pages and components do not embed English text", async () => {
  const files = [
    "src/app/admin/alerts/page.tsx",
    "src/app/admin/deliveries/page.tsx",
    "src/app/admin/analytics/page.tsx",
    "src/app/admin/ops/page.tsx",
    "src/app/admin/hospitals/page.tsx",
    "src/app/admin/hospital-confirmations/page.tsx",
    "src/app/admin/moderation/page.tsx",
    "src/components/AdminAlertsTable.tsx",
    "src/components/VerifiedHospitalsManager.tsx",
    "src/components/HospitalConfirmationManager.tsx",
    "src/components/HospitalConfirmationForm.tsx",
    "src/components/ModerationQueue.tsx",
  ];
  const sources = await Promise.all(
    files.map((file) => readFile(join(process.cwd(), file), "utf8")),
  );
  const banned = [
    "Failed donor alerts",
    "Donor alert deliveries",
    "Platform analytics",
    "Operator health check",
    "Verified hospitals",
    "Moderation queue",
    "Filter by error",
    "No failed alerts.",
    "No flagged requests in the queue.",
    "Could not add hospital.",
    "Take down",
  ];
  for (const [index, source] of sources.entries()) {
    for (const phrase of banned) {
      assert.equal(
        source.includes(phrase),
        false,
        `${files[index]} still has "${phrase}"`,
      );
    }
  }
  for (const file of files) {
    const source = sources[files.indexOf(file)];
    assert.match(source, /t\.admin\./, `${file} does not use the admin dictionary`);
  }
});

test("the language choice is shared with the server through a cookie", async () => {
  const provider = await readFile(
    join(process.cwd(), "src", "components", "LanguageProvider.tsx"),
    "utf8",
  );
  assert.match(provider, /ragatlive_lang/);
  assert.match(provider, /document\.cookie/);
  const server = await readFile(
    join(process.cwd(), "src", "shared", "i18n", "server.ts"),
    "utf8",
  );
  assert.match(server, /cookies\(\)/);
  assert.match(server, /getServerDict/);
});

test("Nepali has no pending translations", () => {
  assert.deepEqual(pendingTranslationKeys("ne"), []);
});

test("the dictionary type is exported for new language files", () => {
  const sample: Dict = dictionaries.en;
  assert.equal(typeof sample.common.languageLabel, "string");
});
