import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

type ShareImageModule = {
  default: () => Response;
  alt: string;
  size: { width: number; height: number };
  contentType: string;
};

test("the support share image is a 1200x630 PNG under 300 KB", async () => {
  const mod = (await import(
    "../src/app/support/opengraph-image"
  )) as unknown as ShareImageModule;
  assert.equal(mod.size.width, 1200);
  assert.equal(mod.size.height, 630);
  assert.equal(mod.contentType, "image/png");
  assert.match(mod.alt, /RagatLive/);
  assert.match(mod.alt, /support/i);

  const response = mod.default();
  const buffer = Buffer.from(await response.arrayBuffer());

  // PNG signature, then the width and height in the IHDR chunk.
  assert.equal(
    buffer.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    "the share image must be a PNG",
  );
  assert.equal(buffer.readUInt32BE(16), 1200);
  assert.equal(buffer.readUInt32BE(20), 630);
  assert.ok(
    buffer.length < 300 * 1024,
    `share image is ${(buffer.length / 1024).toFixed(1)} KB, over the 300 KB limit`,
  );
});

test("the support page metadata does not override the share image", async () => {
  const source = await readFile("src/app/support/page.tsx", "utf8");
  const openGraphStart = source.indexOf("openGraph:");
  const twitterStart = source.indexOf("twitter:");
  assert.ok(openGraphStart >= 0, "support page has openGraph metadata");
  assert.ok(twitterStart > openGraphStart, "support page has twitter metadata");
  const openGraphBlock = source.slice(openGraphStart, twitterStart);
  // A page-level openGraph.images would replace the colocated
  // opengraph-image.tsx file. Keep the image in the file convention.
  assert.ok(
    !/\bimages\s*:/.test(openGraphBlock),
    "openGraph must not set images, or it hides opengraph-image.tsx",
  );
  assert.match(source, /card:\s*"summary_large_image"/);
  assert.match(source, /url:\s*"\/support"/);
});
