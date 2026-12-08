import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { SCHEMA_SQL } from "../src/server/db/schema";

/**
 * The runtime applies `SCHEMA_SQL` on connect; `migrations/*.sql` are the same
 * DDL in order for operators running it by hand or from a migration runner.
 * This test keeps the two from drifting.
 */
test("migrations/*.sql match the runtime schema", () => {
  const files = readdirSync(new URL("../migrations", import.meta.url))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  assert.ok(files.length > 0, "expected at least one migration");

  const sql = files
    .map((name) =>
      readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8").trim(),
    )
    .join("\n");

  assert.equal(SCHEMA_SQL.trim(), sql.trim());
});
