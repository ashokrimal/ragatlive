import { test } from "node:test";
import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import jsQR from "jsqr";
import { DIRECT_SPONSORS } from "../src/shared/direct-sponsors";

const PUBLIC_DIR = path.join(process.cwd(), "public");

async function decodeQr(relativePath: string): Promise<string | null> {
  const file = path.join(PUBLIC_DIR, relativePath);
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const result = jsQR(new Uint8ClampedArray(data), info.width, info.height, {
    inversionAttempts: "attemptBoth",
  });
  return result?.data ?? null;
}

const shown = DIRECT_SPONSORS.filter((item) => !item.hidden);

test("every shown sponsor has a QR image", async () => {
  assert.ok(shown.length > 0, "no sponsor card is shown");
  for (const item of shown) {
    const file = await stat(path.join(PUBLIC_DIR, item.qrSrc));
    assert.ok(file.size > 0, `${item.name} QR image is empty`);
  }
});

test("every shown sponsor QR image decodes", async () => {
  for (const item of shown) {
    const text = await decodeQr(item.qrSrc);
    assert.ok(text, `${item.name} QR image does not decode`);
  }
});

test("each QR image pays the number the card shows", async () => {
  for (const item of shown) {
    assert.ok(item.payTo, `${item.name} has no number to pay`);
    const text = await decodeQr(item.qrSrc);
    assert.ok(
      text && text.includes(item.payTo!),
      `${item.name} QR image does not contain ${item.payTo}: ${text}`,
    );
  }
});

test("each QR image shows the account name the card prints", async () => {
  for (const item of shown) {
    assert.ok(item.holder, `${item.name} has no account name`);
    const text = await decodeQr(item.qrSrc);
    // Bank codes often print the name in capitals.
    assert.ok(
      text && text.toLowerCase().includes(item.holder!.toLowerCase()),
      `${item.name} QR image does not contain ${item.holder}: ${text}`,
    );
  }
});

test("the small copy for phones carries the same number", async () => {
  for (const item of shown) {
    if (!item.qrSrcSet) continue;
    const smallPath = item.qrSrcSet.split(" ")[0];
    const text = await decodeQr(smallPath);
    assert.ok(
      text && text.includes(item.payTo!),
      `${item.name} small copy does not contain ${item.payTo}`,
    );
    const small = await stat(path.join(PUBLIC_DIR, smallPath));
    const full = await stat(path.join(PUBLIC_DIR, item.qrSrc));
    assert.ok(
      small.size < full.size,
      `${item.name} small copy is not smaller than the full one`,
    );
  }
});

test("QR images stay light for slow phones", async () => {
  for (const item of shown) {
    const file = await stat(path.join(PUBLIC_DIR, item.qrSrc));
    assert.ok(
      file.size <= 120 * 1024,
      `${item.name} QR image is ${Math.round(file.size / 1024)} KB`,
    );
  }
});
