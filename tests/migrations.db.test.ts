import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Client } from "pg";

import { SCHEMA_SQL } from "../src/server/db/schema";

/**
 * Prove the SQL that an operator runs by hand.
 *
 * `tests/migrations.test.ts` compares the text of `migrations/*.sql` with
 * `SCHEMA_SQL`. Text can match and still fail on a real database, so this test
 * executes every file in order on an empty database, runs the whole set a
 * second time, then compares the result with a database built from the runtime
 * schema.
 *
 * Skipped unless `TEST_DATABASE_URL` is set. CI provides a postgres service.
 * The role needs the CREATEDB right; the CI and docker-compose roles have it.
 */
const url = process.env.TEST_DATABASE_URL?.trim();
const skip = url ? false : "TEST_DATABASE_URL is not set";

const files = readdirSync(new URL("../migrations/", import.meta.url))
  .filter((name) => name.endsWith(".sql"))
  .sort();

function urlFor(database: string): string {
  const parsed = new URL(url!);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

/** Apply every migration file, and name the file when one fails. */
async function applyAll(client: Client, run: string): Promise<void> {
  for (const name of files) {
    const sql = readFileSync(new URL(`../migrations/${name}`, import.meta.url), "utf8");
    try {
      await client.query(sql);
    } catch (error) {
      throw new Error(`migrations/${name} failed on ${run}: ${(error as Error).message}`);
    }
  }
}

async function createDatabase(admin: Client, name: string): Promise<void> {
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
  } catch (error) {
    throw new Error(
      `Could not create the temporary database "${name}". The role in TEST_DATABASE_URL needs the CREATEDB right; the CI and docker-compose roles have it. ${(error as Error).message}`,
    );
  }
}

/** The parts of the schema an operator depends on, in a stable order. */
async function snapshot(client: Client) {
  const columns = await client.query(`
    SELECT table_name, ordinal_position, column_name, data_type, udt_name,
           is_nullable, column_default, character_maximum_length,
           numeric_precision, numeric_scale, datetime_precision
      FROM information_schema.columns
     WHERE table_schema = 'public'
     ORDER BY table_name, ordinal_position
  `);
  const indexes = await client.query(`
    SELECT tablename, indexname, indexdef
      FROM pg_indexes
     WHERE schemaname = 'public'
     ORDER BY indexname
  `);
  const constraints = await client.query(`
    SELECT conrelid::regclass::text AS table_name, conname, contype,
           pg_get_constraintdef(oid) AS definition
      FROM pg_constraint
     WHERE connamespace = 'public'::regnamespace
     ORDER BY conname
  `);
  const sequences = await client.query(`
    SELECT sequencename, data_type, start_value, increment_by,
           min_value, max_value, cycle
      FROM pg_sequences
     WHERE schemaname = 'public'
     ORDER BY sequencename
  `);
  return {
    columns: columns.rows,
    indexes: indexes.rows,
    constraints: constraints.rows,
    sequences: sequences.rows,
  };
}

test(
  "migrations apply twice and match the runtime schema",
  { skip, timeout: 120_000 },
  async () => {
    const tag = randomUUID().replaceAll("-", "").slice(0, 10);
    const migratedName = `ragatlive_mig_${tag}`;
    const runtimeName = `ragatlive_schema_${tag}`;
    const adminUrl = new URL(url!);
    adminUrl.pathname = "/postgres";

    const admin = new Client({ connectionString: adminUrl.toString() });
    let migrated: Client | undefined;
    let runtime: Client | undefined;

    try {
      await admin.connect();
      await createDatabase(admin, migratedName);
      await createDatabase(admin, runtimeName);

      migrated = new Client({ connectionString: urlFor(migratedName) });
      runtime = new Client({ connectionString: urlFor(runtimeName) });
      await migrated.connect();
      await runtime.connect();

      await applyAll(migrated, "the first run");
      await applyAll(migrated, "the second run");
      await runtime.query(SCHEMA_SQL);

      const fromMigrations = await snapshot(migrated);
      const fromRuntime = await snapshot(runtime);

      assert.ok(fromMigrations.columns.length > 0, "the migrations created no tables");
      for (const part of ["columns", "indexes", "constraints", "sequences"] as const) {
        assert.deepEqual(
          fromMigrations[part],
          fromRuntime[part],
          `the migrations and the runtime schema differ in ${part}`,
        );
      }
    } finally {
      await migrated?.end().catch(() => {});
      await runtime?.end().catch(() => {});
      try {
        await admin.query(`DROP DATABASE IF EXISTS "${migratedName}"`);
      } catch {}
      try {
        await admin.query(`DROP DATABASE IF EXISTS "${runtimeName}"`);
      } catch {}
      try {
        await admin.end();
      } catch {}
    }
  },
);
