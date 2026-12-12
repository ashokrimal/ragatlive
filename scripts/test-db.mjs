#!/usr/bin/env node
// Start the docker-compose Postgres, then run only the database tests.
// One command for a contributor: `npm run test:db`.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const url = "postgres://ragatlive:ragatlive@localhost:5432/ragatlive_test";
const shell = process.platform === "win32";

console.log("Starting the postgres service. The first run pulls the image.");
const up = spawnSync("docker", ["compose", "up", "-d", "--wait", "postgres"], {
  shell,
  stdio: "inherit",
});
if (up.error || up.status !== 0) {
  console.error(
    `Could not start Postgres. Check that Docker is running and that this runs from the repository root.${up.error ? ` ${up.error.message}` : ""}`,
  );
  process.exit(1);
}

const files = readdirSync("tests")
  .filter((name) => name.endsWith(".db.test.ts"))
  .sort()
  .map((name) => `tests/${name}`);

console.log(`\nRunning ${files.length} database test files.`);
const result = spawnSync("npx", ["tsx", "--test", "--test-concurrency=1", ...files], {
  stdio: "inherit",
  shell,
  env: { ...process.env, TEST_DATABASE_URL: url },
});

console.log("\nPostgres is still running. Stop it with: docker compose down");
process.exitCode = result.status ?? 1;
