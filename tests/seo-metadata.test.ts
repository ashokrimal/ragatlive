import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { absoluteUrl } from "../src/shared/utils";
import { pageMetadata } from "../src/shared/seo";

test("absoluteUrl uses NEXT_PUBLIC_SITE_URL and falls back to the production site", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    assert.equal(absoluteUrl("/request"), "https://ragatlive.vercel.app/request");
    process.env.NEXT_PUBLIC_SITE_URL = "https://example.org/";
    assert.equal(absoluteUrl("/request"), "https://example.org/request");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test("pageMetadata sets the page URL, title and description for social previews", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    delete process.env.NEXT_PUBLIC_SITE_URL;
    const meta = pageMetadata({
      title: "Bot channels",
      description: "Chat with the bot.",
      path: "/bots",
    });
    assert.equal(meta.title, "Bot channels");
    assert.equal(meta.description, "Chat with the bot.");
    assert.deepEqual(meta.alternates, { canonical: "/bots" });
    assert.equal(meta.openGraph?.url, "https://ragatlive.vercel.app/bots");
    assert.match(String(meta.openGraph?.title), /Bot channels/);
    assert.equal(meta.openGraph?.description, "Chat with the bot.");
    assert.equal(meta.twitter?.description, "Chat with the bot.");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test("pages use their own metadata and the site URL has one source", async () => {
  const pages: Array<[string, string]> = [
    ["src/app/request/page.tsx", "/request"],
    ["src/app/donor/page.tsx", "/donor"],
    ["src/app/donors/page.tsx", "/donors"],
    ["src/app/bots/page.tsx", "/bots"],
    ["src/app/limitations/page.tsx", "/limitations"],
    ["src/app/whatsapp/page.tsx", "/whatsapp"],
    ["src/app/telegram/page.tsx", "/telegram"],
    ["src/app/discord/page.tsx", "/discord"],
  ];
  for (const [file, url] of pages) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.match(source, /pageMetadata\(/, `${file} should use pageMetadata`);
    assert.ok(source.includes(`path: "${url}"`), `${file} should set its own path`);
  }
  const layout = await readFile(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
  assert.match(layout, /const siteUrl = absoluteUrl\(\)/);
  assert.doesNotMatch(layout, /"https:\/\/ragatlive\.vercel\.app"/);
  const template = await readFile(
    path.join(process.cwd(), ".github/ISSUE_TEMPLATE/bug_report.yml"),
    "utf8",
  );
  assert.ok(template.includes("ragatlive.vercel.app"));
  assert.ok(!template.includes("rakta.ashokrimal"));
});
