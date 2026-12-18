import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

/**
 * Checks the fixed colour tokens in globals.css with the WCAG contrast
 * formula. jsdom cannot compute contrast, so this covers the static pairs.
 * Gradient overlays and images still need a manual check (see ACCESSIBILITY.md).
 */

type Rgb = [number, number, number];

function parseHex(hex: string): Rgb {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((char) => char + char)
          .join("")
      : value;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function luminance(rgb: Rgb): number {
  const channels = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function blend(foreground: Rgb, background: Rgb, alpha: number): Rgb {
  return foreground.map(
    (channel, index) => channel * alpha + background[index] * (1 - alpha),
  ) as Rgb;
}

function parseTokens(css: string): Map<string, string> {
  const theme = css.match(/@theme\s*\{([\s\S]*?)\n\}/);
  assert.ok(theme, "globals.css has an @theme block");
  const tokens = new Map<string, string>();
  for (const match of theme[1].matchAll(/(--color-[\w-]+):\s*(#[0-9a-fA-F]{3,6});/g)) {
    tokens.set(match[1], match[2]);
  }
  return tokens;
}

async function loadTokens() {
  const css = await readFile(join(process.cwd(), "src", "app", "globals.css"), "utf8");
  return { css, tokens: parseTokens(css) };
}

function token(tokens: Map<string, string>, name: string): Rgb {
  const value = tokens.get(name);
  assert.ok(value, `${name} is defined in globals.css`);
  return parseHex(value);
}

test("text and control tokens pass WCAG AA contrast on fixed backgrounds", async () => {
  const { tokens } = await loadTokens();
  const textPairs: Array<[string, string, number]> = [
    ["--color-ink", "--color-paper", 4.5],
    ["--color-ink", "--color-white", 4.5],
    ["--color-ink", "--color-blush", 4.5],
    ["--color-ink-soft", "--color-paper", 4.5],
    ["--color-ink-soft", "--color-white", 4.5],
    ["--color-ink-soft", "--color-blush", 4.5],
    ["--color-blood", "--color-paper", 4.5],
    ["--color-blood", "--color-white", 4.5],
    ["--color-blood", "--color-blush", 4.5],
    ["--color-garnet", "--color-paper", 4.5],
    ["--color-garnet", "--color-white", 4.5],
    ["--color-urgent", "--color-paper", 4.5],
    ["--color-urgent", "--color-white", 4.5],
    ["--color-safe", "--color-paper", 4.5],
    ["--color-safe", "--color-white", 4.5],
    ["--color-line-strong", "--color-paper", 3],
    ["--color-line-strong", "--color-white", 3],
  ];
  for (const [foreground, background, minimum] of textPairs) {
    const ratio = contrast(token(tokens, foreground), token(tokens, background));
    assert.ok(
      ratio >= minimum,
      `${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`,
    );
  }
});

test("white text on filled buttons and gradient ends passes WCAG AA", async () => {
  const { tokens } = await loadTokens();
  const white = parseHex("#ffffff");
  const backgrounds = [
    token(tokens, "--color-blood"),
    token(tokens, "--color-blood-dark"),
    token(tokens, "--color-safe"),
    parseHex("#145435"),
    token(tokens, "--color-ink"),
    token(tokens, "--color-garnet"),
  ];
  for (const background of backgrounds) {
    const ratio = contrast(white, background);
    assert.ok(ratio >= 4.5, `white on button colour is ${ratio.toFixed(2)}:1`);
  }
});

test("white text over the hero grid gradient stays above 4.5:1", async () => {
  const { tokens } = await loadTokens();
  const ink = token(tokens, "--color-ink");
  const blood = token(tokens, "--color-blood");
  const worst = blend(blood, ink, 0.24);
  const ratio = contrast(parseHex("#ffffff"), worst);
  assert.ok(ratio >= 4.5, `hero grid worst case is ${ratio.toFixed(2)}:1`);
});

test("the focus outline is visible on paper and white", async () => {
  const { tokens } = await loadTokens();
  for (const background of ["--color-paper", "--color-white"]) {
    const ratio = contrast(token(tokens, "--color-blood"), token(tokens, background));
    assert.ok(ratio >= 3, `focus outline on ${background} is ${ratio.toFixed(2)}:1`);
  }
});

test("high-contrast overrides keep 3:1 borders and 4.5:1 text", async () => {
  const { css, tokens } = await loadTokens();
  assert.match(css, /html\.high-contrast\s*\{[\s\S]*--color-line-strong:\s*#000000/);
  assert.match(css, /html\.high-contrast\s*\{[\s\S]*--color-ink-soft:\s*#3a3134/);
  const black = parseHex("#000000");
  const inkSoft = parseHex("#3a3134");
  for (const background of ["--color-paper", "--color-white"]) {
    assert.ok(contrast(black, token(tokens, background)) >= 3);
    assert.ok(contrast(inkSoft, token(tokens, background)) >= 4.5);
  }
});

test("ACCESSIBILITY.md has a short manual device checklist", async () => {
  const doc = await readFile(join(process.cwd(), "ACCESSIBILITY.md"), "utf8");
  assert.match(doc, /## Manual device checklist/);
  for (const phrase of [
    "Screen reader",
    "200% zoom",
    "Request-status",
    "Admin pages",
    "gradients and images",
    "Device and date",
  ]) {
    assert.ok(doc.includes(phrase), `manual checklist is missing "${phrase}"`);
  }
  assert.match(doc, /- \[ \] /, "manual checklist has checkboxes");
});
