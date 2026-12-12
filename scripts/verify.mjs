#!/usr/bin/env node
// One command for a reviewer: a fresh .next, the Prisma client, typegen,
// typecheck and the test suite, then a list of the test files that skipped and
// why.
//
// Two things make a local run hard to read. A stale .next can fail typecheck on
// a route that is not in the change under review. And `npm test` prints a total
// such as "34 skipped" without naming the files. This runs one test file at a
// time, so each skip can be printed with its file and its reason.
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const windows = process.platform === "win32";
const options = { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, shell: windows };

function step(label, command, args) {
  console.log(`\n### ${label}`);
  const result = spawnSync(command, args, { ...options, stdio: "inherit" });
  if (result.status !== 0) console.log(`(exit ${result.status})`);
  return result.status === 0;
}

console.log("Removing .next, so a stale build cannot fail typecheck.");
rmSync(".next", { recursive: true, force: true });

let ok = step("Prisma client", "npm", ["run", "prisma:generate"]);
ok = step("Next typegen", "npm", ["run", "typegen"]) && ok;
ok = step("Typecheck", "npm", ["run", "typecheck"]) && ok;

const files = readdirSync("tests")
  .filter((name) => name.endsWith(".test.ts"))
  .sort();
const totals = { tests: 0, pass: 0, fail: 0, skipped: 0 };
const failedFiles = [];
const skippedFiles = [];

console.log(`\n### Test suite (${files.length} files)`);
for (const name of files) {
  const result = spawnSync("npx", ["tsx", "--test", "--test-reporter=tap", join("tests", name)], options);
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  const count = (field) => Number(output.match(new RegExp(`^# ${field} (\\d+)$`, "m"))?.[1] ?? 0);
  const counts = { tests: count("tests"), pass: count("pass"), fail: count("fail"), skipped: count("skipped") };
  for (const key of Object.keys(totals)) totals[key] += counts[key];

  const failed = counts.fail > 0 || result.status !== 0;
  if (failed) failedFiles.push(name);
  if (counts.skipped > 0) {
    const reasons = [...new Set([...output.matchAll(/^ok \d+ - .* # SKIP (.+)$/gm)].map((match) => match[1].trim()))];
    skippedFiles.push({ name, counts, reasons });
  }
  console.log(`${failed ? "FAIL" : "ok  "}  tests/${name}  ${counts.pass} pass, ${counts.fail} fail, ${counts.skipped} skipped`);
  if (failed) console.log(output);
}

console.log("\n### Summary");
console.log(`${totals.tests} tests: ${totals.pass} pass, ${totals.fail} fail, ${totals.skipped} skipped.`);

if (skippedFiles.length > 0) {
  console.log("\nSkipped files:");
  for (const { name, counts, reasons } of skippedFiles) {
    console.log(`- tests/${name}: ${counts.skipped} skipped -- ${reasons.join("; ") || "no reason given"}`);
  }
} else {
  console.log("No test was skipped.");
}

if (failedFiles.length > 0) {
  console.log(`\nFailed files: ${failedFiles.map((name) => `tests/${name}`).join(", ")}`);
}
process.exit(ok && totals.fail === 0 && failedFiles.length === 0 ? 0 : 1);
