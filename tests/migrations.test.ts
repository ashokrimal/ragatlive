import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { SCHEMA_SQL } from "../src/server/db/schema";

function migrationFiles(): string[] {
  return readdirSync(new URL("../migrations", import.meta.url))
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

/**
 * The runtime applies `SCHEMA_SQL` on connect; `migrations/*.sql` are the same
 * DDL in order for operators running it by hand or from a migration runner.
 * This test keeps the two from drifting.
 */
test("migrations/*.sql match the runtime schema", () => {
  const files = migrationFiles();
  assert.ok(files.length > 0, "expected at least one migration");

  const sql = files
    .map((name) =>
      readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8").trim(),
    )
    .join("\n");

  assert.equal(SCHEMA_SQL.trim(), sql.trim());
});

/**
 * Files are applied in name order, so two files with the same number apply in
 * whatever order their suffixes sort, not in the order the authors meant.
 * Merging two pull requests that each add `0020_*.sql` is the common cause.
 */
test("migration file numbers are unique", () => {
  const byNumber = new Map<string, string[]>();

  for (const name of migrationFiles()) {
    const match = /^(\d{4})_[a-z0-9_]+\.sql$/.exec(name);
    assert.ok(match, `${name}: name must be NNNN_lower_snake_case.sql`);
    const number = match[1];
    byNumber.set(number, [...(byNumber.get(number) ?? []), name]);
  }

  const clashes = [...byNumber.entries()].filter(([, names]) => names.length > 1);
  assert.deepEqual(
    clashes.map(([number, names]) => `${number}: ${names.join(", ")}`),
    [],
    "two migrations share a number; renumber the newer one",
  );
});
