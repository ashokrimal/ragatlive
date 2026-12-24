import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value === null || typeof value !== "object") return [];
  return Object.values(value as Record<string, unknown>).flatMap(strings);
}

test("no user-facing text tells a family to close with the last four digits", () => {
  for (const [lang, source] of Object.entries(localeSources)) {
    for (const text of strings(source)) {
      assert.doesNotMatch(
        text,
        /last\s+(4|four)\s+digits|अन्तिम\s+४\s+अंक/i,
        `${lang}: "${text}"`,
      );
    }
  }
});

test("FAQ and chat answers describe the private close link and the bot commands", () => {
  const en = localeSources.en;
  const ne = localeSources.ne;
  const enFaq = en?.faq?.items?.[0]?.a ?? "";
  const neFaq = ne?.faq?.items?.[0]?.a ?? "";
  for (const text of [enFaq, neFaq]) {
    assert.match(text, /close token|क्लोज टोकन/);
    assert.match(text, /DONE/);
    assert.match(text, /\/done/);
  }
  assert.match(en?.chat?.closeAnswer ?? "", /private close link/i);
  assert.match(ne?.chat?.closeAnswer ?? "", /निजी क्लोज लिङ्क/);
  assert.match(en?.chat?.howAnswer ?? "", /private close link/i);
  assert.match(ne?.chat?.howAnswer ?? "", /निजी क्लोज लिङ्क/);
});

test("the status page uses the shared close help keys", async () => {
  const view = await read("src/components/RequestStatusView.tsx");
  assert.match(view, /t\.requestStatus\.closeUsesToken/);
  assert.match(view, /t\.requestStatus\.closeNeedsPrivateLink/);
  assert.match(view, /t\.requestStatus\.closeWhatsappHint/);
  assert.doesNotMatch(view, /Open the secret link you saved/);
  assert.doesNotMatch(view, /This uses the secret close token saved in your link/);
});

test("the API needs the close token, with last-4 digits only for legacy rows", async () => {
  const route = await read("src/app/api/requests/[code]/route.ts");
  assert.match(route, /const isClose = action === "FULFILLED" \|\| action === "CANCELLED";/);
  assert.match(route, /const hasToken = Boolean\(existing\.closeTokenHash\);/);
  assert.match(route, /if \(hasToken\)/);
  assert.match(route, /body\.closeToken/);
  assert.match(route, /\} else if \(isClose && action === "FULFILLED"\) \{/);
  assert.match(route, /body\.verifyLast4/);
});

test("the request route has no unauthenticated close-by-phone POST handler", async () => {
  const route = await read("src/app/api/requests/[code]/route.ts");
  assert.doesNotMatch(route, /export async function POST\b/);
  assert.doesNotMatch(route, /getActiveRequestForWaId/);
  assert.doesNotMatch(route, /body\.waId/);
});

test("docs explain the private close link and the legacy fallback", async () => {
  const readme = await read("README.md");
  assert.match(readme, /private close link you got when you posted/);
  assert.match(readme, /reply \*\*DONE\*\*/);
  assert.doesNotMatch(readme, /last\s+four\s+digits/i);

  const reference = await read("docs/reference.md");
  assert.match(reference, /private close link/);
  assert.match(reference, /close_token_hash/);
  assert.match(reference, /fall back to entering the last 4 digits/);

  const developers = await read("DEVELOPERS.md");
  assert.match(developers, /private `closeToken`/);
  assert.match(developers, /verifyLast4/);
});

test("the WhatsApp wrong-number reply points to the private close link, not a public link", async () => {
  const handlers = await read("src/features/whatsapp/handlers.ts");
  assert.match(handlers, /reply DONE from the chat that posted it/);
  assert.doesNotMatch(handlers, /secret close token in that link instead/);
});
