import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import path from "node:path";

test("footer links point to the right pages with no duplicates", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/components/SiteFooter.tsx"),
    "utf8",
  );

  const links = [...source.matchAll(/<Link[^>]*href="([^"]+)"[^>]*>\s*\{([^}]+)\}/g)].map(
    (match) => ({ href: match[1], label: match[2].trim() }),
  );
  assert.ok(links.length > 0, "no footer links found");

  const discord = links.find((link) => link.label === "t.home.footerDiscord");
  assert.ok(discord, "Discord link missing");
  assert.equal(discord.href, "/discord");

  const limitations = links.find(
    (link) => link.label === "t.home.footerLimitations",
  );
  assert.ok(limitations, "Limitations link missing");
  assert.equal(limitations.href, "/limitations");

  const hrefs = links.map((link) => link.href);
  assert.equal(
    new Set(hrefs).size,
    hrefs.length,
    `duplicate footer links: ${hrefs.join(", ")}`,
  );
});

test("the sitewide layout keeps the Limitations page reachable", async () => {
  const layout = await readFile(
    path.join(process.cwd(), "src/app/layout.tsx"),
    "utf8",
  );
  assert.match(layout, /<DevNotice \/>/);

  const notice = await readFile(
    path.join(process.cwd(), "src/components/DevNotice.tsx"),
    "utf8",
  );
  assert.match(notice, /href="\/limitations"/);
});
