import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("support share links and copy button point to the site /support URL", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/SupportPageClient.tsx"),
    "utf8",
  );
  const start = source.indexOf("const shareLinks = [");
  const end = source.indexOf("const supporters = [...approvedSupporters]", start);
  assert.ok(start > 0 && end > start, "shareLinks block not found");
  const block = source.slice(start, end);

  assert.ok(source.includes('const shareUrl = absoluteUrl("/support");'));
  assert.match(block, /s\.shareText\.replace\("\{url\}", shareUrl\)/);
  assert.match(block, /s\.shareTextShort\.replace\("\{url\}", shareUrl\)/);
  assert.match(block, /sharer\.php\?u=\$\{encodeURIComponent\(shareUrl\)\}/);
  assert.match(block, /t\.me\/share\/url\?url=\$\{encodeURIComponent\(\s*shareUrl,\s*\)\}/);
  assert.doesNotMatch(block, /REPO_URL/);

  assert.match(source, /<CopyLinkButton url=\{shareUrl\} \/>/);
  assert.doesNotMatch(source, /<CopyLinkButton url=\{REPO_URL\} \/>/);

  // Help actions stay on the local contributors and blood banks pages.
  assert.match(source, /href="\/contributors"/);
  assert.match(source, /href="\/blood-banks"/);
  assert.doesNotMatch(source, /href=\{`\$\{REPO_URL\}\/issues\/new`\}/);
  assert.doesNotMatch(source, /adding-a-language\.md/);
});
