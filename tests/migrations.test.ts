import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { SCHEMA_SQL } from "../src/server/db/schema";

/**
 * The runtime applies `SCHEMA_SQL` on connect; `migrations/0001_init.sql` is
 * the same DDL for operators running it by hand or from a migration runner.
 * This test keeps the two from drifting.
 */
test("migrations/0001_init.sql matches the runtime schema", () => {
  const sql = readFileSync(
    new URL("../migrations/0001_init.sql", import.meta.url),
    "utf8",
  );
  assert.equal(SCHEMA_SQL.trim(), sql.trim());
});
