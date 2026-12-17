import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

async function tsxFiles(relativeDir: string): Promise<string[]> {
  const root = path.join(process.cwd(), relativeDir);
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".tsx"))
    .map((entry) => path.relative(process.cwd(), path.join(entry.parentPath, entry.name)));
}

test("the loading shell renders neutral shapes only, with no chrome", async () => {
  const skeletons = await read("src/components/PageSkeletons.tsx");
  assert.doesNotMatch(skeletons, /SiteHeader/);
  assert.doesNotMatch(skeletons, /SiteFooter/);
  assert.doesNotMatch(skeletons, /<header\b/);
  assert.doesNotMatch(skeletons, /<footer\b/);
  assert.doesNotMatch(skeletons, /<main\b/);
  assert.match(skeletons, /data-loading-skeleton="true"/);
  assert.match(skeletons, /aria-hidden="true"/);
});

test("route loading files render only a skeleton", async () => {
  const files = (await tsxFiles("src/app")).filter((file) =>
    file.endsWith(`${path.sep}loading.tsx`),
  );
  assert.ok(files.length > 0, "no loading files found");
  for (const file of files) {
    const source = await read(file);
    assert.doesNotMatch(source, /SiteHeader|SiteFooter|<header\b|<footer\b|<main\b/);
  }
});

test("each page renders one header before one footer", async () => {
  const files = [
    ...(await tsxFiles("src/app")),
    ...(await tsxFiles("src/components")),
  ];
  let checked = 0;
  for (const file of files) {
    const source = await read(file);
    if (!/import .*SiteHeader/.test(source)) continue;
    checked += 1;
    const headers = source.match(/<SiteHeader\s*\/>/g) ?? [];
    const footers = source.match(/<SiteFooter\s*\/>/g) ?? [];
    assert.equal(headers.length, 1, `${file} should render one header`);
    assert.equal(footers.length, 1, `${file} should render one footer`);
    assert.ok(
      source.indexOf("<SiteHeader />") < source.indexOf("<SiteFooter />"),
      `${file} should render the header before the footer`,
    );
    if (source.includes("<main")) {
      const main = source.indexOf("<main");
      assert.ok(
        source.indexOf("<SiteHeader />") < main &&
          main < source.indexOf("<SiteFooter />"),
        `${file} should put main between the header and the footer`,
      );
    }
  }
  assert.ok(checked >= 10, `only checked ${checked} files with page chrome`);
});

test("the loading shell is the only shared skeleton wrapper", async () => {
  const skeletons = await read("src/components/PageSkeletons.tsx");
  const detail = await read("src/components/DetailSkeletons.tsx");
  assert.match(skeletons, /export function LoadingShell/);
  assert.match(detail, /LoadingShell/);
  assert.doesNotMatch(detail, /SiteHeader|SiteFooter/);
});
