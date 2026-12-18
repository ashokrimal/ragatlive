import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  loadPosterToken,
  posterStatusPath,
  posterTokenKey,
  savePosterToken,
} from "../src/features/requests/poster-access";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

async function read(...parts: string[]) {
  return readFile(path.join(process.cwd(), ...parts), "utf8");
}

test("poster token is saved and loaded per request in session storage", () => {
  const storage = memoryStorage();
  savePosterToken(storage, "ab12cd", " secret-token ");
  assert.equal(storage.getItem(posterTokenKey("AB12CD")), "secret-token");
  assert.equal(loadPosterToken(storage, "AB12CD"), "secret-token");
  assert.equal(loadPosterToken(storage, "OTHER1"), null);
  savePosterToken(storage, "AB12CD", "   ");
  assert.equal(loadPosterToken(storage, "AB12CD"), "secret-token");
});

test("poster status path carries both new flag and private token", () => {
  assert.equal(
    posterStatusPath("ab12cd", "abc+123/=", true),
    "/r/AB12CD?new=1&token=abc%2B123%2F%3D",
  );
  assert.equal(posterStatusPath("AB12CD", "", false), "/r/AB12CD");
});

test("request form sends the poster to the private status link", async () => {
  const form = await read("src/components/RequestForm.tsx");
  assert.match(form, /closeToken\?: string/);
  assert.match(form, /savePosterToken\(window\.sessionStorage, data\.request\.shortCode, token\)/);
  assert.match(form, /posterStatusPath\(data\.request\.shortCode, token, true\)/);
});

test("status page restores poster access and shares a clean link", async () => {
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(view, /const shareUrl = `\$\{origin\}\/r\/\$\{request\.shortCode\}`;/);
  assert.doesNotMatch(view, /const shareUrl = .*closeToken/);
  assert.match(view, /loadPosterToken\(window\.sessionStorage, request\.shortCode\)/);
  assert.match(view, /savePosterToken\(window\.sessionStorage, request\.shortCode, token\)/);
  assert.match(view, /justCreated \|\| Boolean\(closeToken\)/);
  assert.match(view, /request\.phoneVerified/);
  assert.match(view, /\/api\/verify\/phone/);
  assert.match(view, /\/verify-phone/);
});

test("request API still returns the private close token", async () => {
  const route = await read("src/app/api/requests/route.ts");
  assert.match(route, /closeToken: created\.closeToken/);
});
