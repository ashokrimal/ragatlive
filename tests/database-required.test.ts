import assert from "node:assert/strict";
import test from "node:test";

import { getStats, pingDatabase } from "../src/server/db";

function resetDb() {
  delete (globalThis as unknown as { __ragatLiveDb?: unknown }).__ragatLiveDb;
}

function withoutDatabase() {
  const saved = { ...process.env };
  delete process.env.DATABASE_URL_POOLED;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  delete process.env.PRISMA_DATABASE_URL;
  return () => {
    process.env = saved;
    resetDb();
  };
}

test("production refuses to fall back to the memory store", async () => {
  const restore = withoutDatabase();
  (process.env as Record<string, string | undefined>).NODE_ENV = "production";
  resetDb();
  try {
    const ping = await pingDatabase();
    assert.equal(ping.ok, false);
    assert.equal(ping.mode, "none");
    assert.match(ping.error ?? "", /Production requires PostgreSQL/);

    await assert.rejects(() => getStats(), /Production requires PostgreSQL/);
  } finally {
    restore();
  }
});

test("local development can still use the memory store", async () => {
  const restore = withoutDatabase();
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  resetDb();
  try {
    const ping = await pingDatabase();
    assert.equal(ping.ok, true);
    assert.equal(ping.mode, "memory");
    const stats = await getStats();
    assert.equal(stats.donors, 0);
  } finally {
    restore();
  }
});
