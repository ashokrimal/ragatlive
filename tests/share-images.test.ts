import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

type ShareImageModule = {
  default: (props?: { params: Promise<{ code: string }> }) => Response | Promise<Response>;
  alt: string;
  size: { width: number; height: number };
  contentType: string;
};

async function checkImage(modulePath: string, props?: { params: Promise<{ code: string }> }) {
  const mod = (await import(modulePath)) as unknown as ShareImageModule;
  assert.equal(mod.size.width, 1200);
  assert.equal(mod.size.height, 630);
  assert.equal(mod.contentType, "image/png");
  assert.ok(mod.alt.trim().length > 0, "share image must have alt text");
  assert.match(mod.alt, /RagatLive/);

  const response = await mod.default(props);
  const buffer = Buffer.from(await response.arrayBuffer());
  assert.equal(
    buffer.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    "the share image must be a PNG",
  );
  assert.equal(buffer.readUInt32BE(16), 1200);
  assert.equal(buffer.readUInt32BE(20), 630);
  const kb = buffer.length / 1024;
  assert.ok(kb < 200, `share image is ${kb.toFixed(1)} KB, over the 200 KB limit`);
  return mod;
}

test("the home share image is a 1200x630 PNG under 200 KB with alt text", async () => {
  const mod = await checkImage("../src/app/opengraph-image");
  assert.match(mod.alt, /blood requests/i);
});

test("the request share image is a 1200x630 PNG under 200 KB with alt text", async () => {
  const mod = await checkImage("../src/app/request/opengraph-image");
  assert.match(mod.alt, /blood request/i);
});

test("the status share image is a 1200x630 PNG under 200 KB with alt text", async () => {
  const mod = await checkImage("../src/app/r/[code]/opengraph-image", {
    params: Promise.resolve({ code: "TEST" }),
  });
  assert.match(mod.alt, /blood request/i);
});

test("page metadata does not override the file-based share images", async () => {
  for (const file of [
    "src/app/page.tsx",
    "src/app/request/page.tsx",
    "src/app/r/[code]/page.tsx",
  ]) {
    const source = await readFile(path.join(process.cwd(), file), "utf8");
    assert.doesNotMatch(
      source,
      /\bimages\s*:/,
      `${file} must not set openGraph.images or twitter.images`,
    );
  }
  const seo = await readFile(
    path.join(process.cwd(), "src/shared/seo.ts"),
    "utf8",
  );
  assert.doesNotMatch(seo, /\bimages\s*:/);
});

test("the status page asks X for a large image card", async () => {
  const source = await readFile(
    path.join(process.cwd(), "src/app/r/[code]/page.tsx"),
    "utf8",
  );
  assert.match(source, /card:\s*"summary_large_image"/);
});
