import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { en } from "../src/shared/i18n/locales/en";
import { ne } from "../src/shared/i18n/locales/ne";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the hero images are compressed WebP files under 150 KB", async () => {
  const dir = path.join(process.cwd(), "src/assets/images");
  const files = await readdir(dir);
  const images = files.filter((name) => /\.(webp|avif)$/i.test(name));
  assert.ok(images.length >= 2, "expected two hero images");
  for (const name of images) {
    const info = await stat(path.join(dir, name));
    assert.ok(info.size < 150 * 1024, `${name} is ${info.size} bytes`);
  }
  assert.ok(
    !files.some((name) => /\.(jpe?g|png)$/i.test(name)),
    "old uncompressed hero photos should be removed",
  );
});

test("the main hero is preloaded and the below-fold image is lazy-loaded", async () => {
  const sections = await read("src/components/HomeSections.tsx");
  assert.match(sections, /hero_blood_coordination_1796654356427\.webp/);
  assert.match(sections, /hospital_gate_mobile_1796654355455\.webp/);
  assert.match(sections, /rel="preload"[\s\S]*?as="image"[\s\S]*?type="image\/webp"[\s\S]*?fetchPriority="high"/);
  assert.match(sections, /src=\{heroCoordinationImg\.src\}[\s\S]*?fetchPriority="high"/);
  assert.match(sections, /src=\{gateMobileImg\.src\}[\s\S]*?loading="lazy"/);
});

test("hero captions and alt text say the photos are illustrations", () => {
  assert.match(String(en.home?.heroCaption), /^Illustration:/);
  assert.match(String(en.home?.heroCaptionQuiet), /^Illustration:/);
  assert.doesNotMatch(String(en.home?.heroCaption), /Kathmandu coordination desk/);
  assert.match(String(ne.home?.heroCaption), /^चित्रण:/);
  assert.match(String(ne.home?.heroCaptionQuiet), /^चित्रण:/);
  assert.doesNotMatch(String(ne.home?.heroCaption), /काठमाडौं समन्वय डेस्क/);
  assert.match(String(en.home?.heroImageAlt), /^Illustration of/);
  assert.match(String(ne.home?.heroImageAlt), /चित्रण/);
  assert.match(String(en.home?.mechanismImageAlt), /^Illustration of/);
  assert.match(String(ne.home?.mechanismImageAlt), /^चित्रण:/);
});
