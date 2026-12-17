import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("the footer shortcuts button hides on phones and coarse pointers", async () => {
  const footer = await read("src/components/SiteFooter.tsx");
  const button = footer.slice(footer.indexOf("OPEN_SHORTCUTS_EVENT"), footer.indexOf("</button>"));
  assert.match(button, /\bhidden\b/);
  assert.match(button, /\bsm:pointer-fine:inline-flex\b/);
  assert.doesNotMatch(button, /className="inline-flex/);
  assert.match(button, /t\.shortcuts\.buttonLabel/);
});

test("the board search slash hint shows only with a fine pointer at sm and up", async () => {
  const board = await read("src/components/LiveBoard.tsx");
  const kbdStart = board.indexOf("<kbd");
  const kbd = board.slice(kbdStart, board.indexOf("</kbd>", kbdStart));
  assert.match(kbd, /\bhidden\b/);
  assert.match(kbd, /\bsm:pointer-fine:inline-flex\b/);
  assert.doesNotMatch(kbd, /\bsm:inline-flex\b/);
});

test("keyboard shortcuts still work while the hints are hidden", async () => {
  const shortcuts = await read("src/components/GlobalShortcuts.tsx");
  assert.match(shortcuts, /key === "\/"/);
  assert.match(shortcuts, /key === "\?"/);
  assert.match(shortcuts, /window\.addEventListener\("keydown"/);
});
