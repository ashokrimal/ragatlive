import { beforeEach, test } from "node:test";
import { memoryStore, scenarios } from "./store-parity.scenarios";

/**
 * The memory half of the store parity list. It needs no database, so it runs
 * on any machine. `store-parity.db.test.ts` runs the same list on PostgreSQL.
 */

beforeEach(async () => {
  await memoryStore.reset();
});

for (const scenario of scenarios) {
  test(`${scenario.name} · memory`, async () => {
    await scenario.run(memoryStore);
  });
}
