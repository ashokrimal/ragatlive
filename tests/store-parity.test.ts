import { beforeEach } from "node:test";
import { memoryStore, runScenarioTests } from "./store-parity.scenarios";

/**
 * The memory half of the store parity list. It needs no database, so it runs
 * on any machine. `store-parity.db.test.ts` runs the same list on PostgreSQL.
 *
 * `memory.ts` keeps one store on globalThis with an `??=` initialiser, so
 * deleting the key gives the next scenario a clean store.
 */
beforeEach(() => {
  delete (globalThis as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb;
});

runScenarioTests(memoryStore, "memory");
