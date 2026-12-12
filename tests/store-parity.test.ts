import { beforeEach } from "node:test";
import { memResetStore } from "../src/server/db/memory";
import { memoryStore, runScenarioTests } from "./store-parity.scenarios";

/**
 * The memory half of the store parity list. It needs no database, so it runs
 * on any machine. `store-parity.db.test.ts` runs the same list on PostgreSQL.
 *
 */
beforeEach(() => {
  memResetStore();
});

runScenarioTests(memoryStore, "memory");
