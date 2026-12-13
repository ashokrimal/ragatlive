#!/usr/bin/env node
// One command for a reviewer: a fresh .next, the Prisma client, typegen,
// typecheck and the test suite, then the name and reason of each test file that
// skipped. A stale .next can fail typecheck on a route outside the change. And
// `npm test` prints "34 skipped" without naming the files. So this runs one test
// file at a time and reads its TAP summary.
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const options = {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  // npm and npx are .cmd files on Windows.
  shell: process.platform === "win32",
};

function step(label, args) {
  console.log(`\n### ${label}`);
  const result = spawnSync("npm", ["run", ...args], { ...options, stdio: "inherit" });
  if (result.status !== 0) console.log(result.error ? `(${result.error.message})` : `(exit ${result.status})`);
  return result.status === 0;
}

console.log("Removing .next, so a stale build cannot fail typecheck.");
rmSync(".next", { recursive: true, force: true });

let ok = step("Prisma client", ["prisma:generate"]);
ok = step("Next typegen", ["typegen"]) && ok;
ok = step("Typecheck", ["typecheck"]) && ok;

const files = readdirSync("tests")
  .filter((name) => name.endsWith(".test.ts"))
  .sort();
const totals = { tests: 0, pass: 0, fail: 0, skipped: 0 };
const failedFiles = [];

console.log(`\n### Test suite (${files.length} files)`);
for (const name of files) {
  const result = spawnSync("npx", ["tsx", "--test", "--test-reporter=tap", join("tests", name)], options);
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  const count = (field) => Number(output.match(new RegExp(`^# ${field} (\\d+)$`, "m"))?.[1] ?? 0);
  const counts = { tests: count("tests"), pass: count("pass"), fail: count("fail"), skipped: count("skipped") };
  for (const key of Object.keys(totals)) totals[key] += counts[key];

  // A crash before any test runs gives a non-zero status and no TAP summary.
  const failed = result.status !== 0;
  if (failed) failedFiles.push(name);

  const reasons = [...new Set([...output.matchAll(/^ok \d+ - .* # SKIP (.+)$/gm)].map((match) => match[1].trim()))];
  console.log(`${failed ? "FAIL" : "ok  "}  tests/${name}  ${counts.pass} pass, ${counts.fail} fail, ${counts.skipped} skipped`);
  if (counts.skipped > 0) {
    console.log(`      skipped: ${reasons.join("; ") || "no reason given"}`);
  }
  if (failed) console.log(output);
}

console.log("\n### Summary");
console.log(`${totals.tests} tests: ${totals.pass} pass, ${totals.fail} fail, ${totals.skipped} skipped.`);
if (failedFiles.length > 0) {
  console.log(`Failed files: ${failedFiles.map((name) => `tests/${name}`).join(", ")}`);
}

// Set the code instead of calling process.exit, so a piped console.log flushes.
process.exitCode = ok && failedFiles.length === 0 ? 0 : 1;
