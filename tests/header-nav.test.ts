import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { localeSources } from "../src/shared/i18n";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

function hrefs(source: string): string[] {
  return [...source.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
}

test("the header keeps only the main journeys", async () => {
  const header = await read("src/components/SiteHeader.tsx");
  const linksBlock = header.slice(header.indexOf("const links = ["), header.indexOf("const mobileLinks"));
  assert.ok(linksBlock.length > 0, "header links array missing");

  const navHrefs = [...linksBlock.matchAll(/href:\s*"([^"]+)"/g)].map(
    (match) => match[1],
  );
  assert.deepEqual(navHrefs, ["/", "/donor", "/bots", "/support"]);
  assert.doesNotMatch(header, /href="\/donors"/);
  assert.doesNotMatch(header, /href="\/blood-banks"/);
  assert.doesNotMatch(header, /href="\/contributors"/);
  assert.match(header, /min-h-11/);
});

test("header and footer together reach every public page", async () => {
  const header = await read("src/components/SiteHeader.tsx");
  const footer = await read("src/components/SiteFooter.tsx");
  const all = new Set([...hrefs(header), ...hrefs(footer)]);

  for (const route of [
    "/",
    "/request",
    "/donor",
    "/donors",
    "/blood-banks",
    "/bots",
    "/contributors",
    "/support",
    "/discord",
    "/telegram",
    "/whatsapp",
    "/limitations",
    "/terms-of-service",
    "/privacy-policy",
  ]) {
    assert.ok(all.has(route), `no header or footer link to ${route}`);
  }
});

test("narrow layouts keep the logo name and board tabs usable", async () => {
  const header = await read("src/components/SiteHeader.tsx");
  const logo = await read("src/components/Logo.tsx");
  const board = await read("src/components/LiveBoard.tsx");
  assert.match(header, /<Logo hideTextOnSmall \/>/);
  assert.match(logo, /aria-label="RagatLive home"/);
  assert.match(logo, /min-\[360px\]:inline/);
  assert.match(board, /grid-cols-2[^"]*min-\[390px\]:flex/);
});

test("header labels are distinct and use dictionary keys", async () => {
  assert.equal(localeSources.en.nav?.findDonors, "Find donors");
  assert.equal(localeSources.en.nav?.becomeDonor, "Become a donor");
  assert.notEqual(localeSources.en.nav?.findDonors, localeSources.en.nav?.becomeDonor);
  assert.equal(localeSources.ne.nav?.findDonors, "रक्तदाता खोज्नुहोस्");
  assert.equal(localeSources.ne.nav?.becomeDonor, "रक्तदाता बन्नुहोस्");

  const header = await read("src/components/SiteHeader.tsx");
  assert.match(header, /t\.nav\.openMenu/);
  assert.match(header, /t\.nav\.closeMenu/);
  assert.match(header, /t\.nav\.primary/);
  assert.match(header, /t\.nav\.mobileNav/);
});
