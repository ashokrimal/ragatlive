import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import { rmSync } from "node:fs";
import { after, before, test } from "node:test";

import axe from "axe-core";
import { JSDOM, VirtualConsole } from "jsdom";

/**
 * Automated accessibility check with axe-core for the public pages.
 *
 * The test starts a local Next dev server with the in-memory store (or
 * `TEST_DATABASE_URL` in CI), fetches each page's server-rendered HTML and runs
 * axe in jsdom. No browser download is needed.
 *
 * `color-contrast` is disabled: jsdom has no layout or canvas, so axe cannot
 * compute colours. Contrast stays a manual check (see ACCESSIBILITY.md).
 *
 * Set `A11Y_BASE_URL` to run the same check against an already-running site,
 * for example `A11Y_BASE_URL=https://ragatlive.vercel.app npm test`.
 */

const PAGES = [
  "/",
  "/request",
  "/donor",
  "/donors",
  "/bots",
  "/whatsapp",
  "/contributors",
  "/limitations",
  "/privacy-policy",
  "/terms-of-service",
];

const AXE_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];

const DIST_DIR = ".next-a11y";

let server: ChildProcess | undefined;
let baseUrl = process.env.A11Y_BASE_URL?.replace(/\/$/, "") ?? "";
let serverLog = "";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (typeof address === "object" && address) {
        const { port } = address;
        probe.close(() => resolve(port));
      } else {
        probe.close(() => reject(new Error("Could not get a free port")));
      }
    });
  });
}

async function waitForServer(url: string, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server?.exitCode !== null && server?.exitCode !== undefined) {
      throw new Error(`Next dev exited early.\n${serverLog}`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
      if (response.ok) return;
    } catch {
      /* not ready yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Next dev did not answer ${url} in ${timeoutMs}ms.\n${serverLog}`);
}

before(async () => {
  if (baseUrl) return;

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;

  // Without a database the app falls back to its in-memory store, which is
  // enough to render empty public pages. CI passes TEST_DATABASE_URL.
  const databaseUrl =
    process.env.DATABASE_URL ??
    process.env.TEST_DATABASE_URL ??
    "postgres://a11y:a11y@127.0.0.1:1/a11y";

  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "-p",
      String(port),
      "-H",
      "127.0.0.1",
    ],
    {
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        NEXT_DIST_DIR: DIST_DIR,
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );

  server.stdout?.on("data", (chunk) => {
    serverLog += String(chunk);
  });
  server.stderr?.on("data", (chunk) => {
    serverLog += String(chunk);
  });

  await waitForServer(`${baseUrl}/api/health`, 120_000);
});

after(() => {
  if (!server?.pid) return;
  try {
    // Negative pid kills the whole process group, including Next workers.
    process.kill(-server.pid, "SIGKILL");
  } catch {
    /* already gone */
  }
  try {
    rmSync(DIST_DIR, { recursive: true, force: true });
  } catch {
    /* a leftover folder is not a test failure */
  }
});

for (const page of PAGES) {
  test(`axe: ${page} has no WCAG violations`, { timeout: 120_000 }, async () => {
    const response = await fetch(`${baseUrl}${page}`, {
      signal: AbortSignal.timeout(120_000),
    });
    assert.equal(response.status, 200, `${page} did not return 200`);

    const html = await response.text();
    const dom = new JSDOM(html, {
      url: `${baseUrl}${page}`,
      runScripts: "outside-only",
      pretendToBeVisual: true,
      virtualConsole: new VirtualConsole(),
    });

    dom.window.eval(axe.source);
    const results = await (
      dom.window as unknown as {
        axe: {
          run: (
            element: Document,
            options: Record<string, unknown>,
          ) => Promise<{
            violations: Array<{
              id: string;
              impact: string | null;
              help: string;
              nodes: Array<{ target: unknown[] }>;
            }>;
          }>;
        };
      }
    ).axe.run(dom.window.document, {
      runOnly: { type: "tag", values: AXE_TAGS },
      rules: { "color-contrast": { enabled: false } },
    });

    const summary = results.violations
      .map(
        (violation) =>
          `- ${violation.id} (${violation.impact ?? "unknown"}): ${violation.help}\n` +
          violation.nodes
            .map((node) => `    ${node.target.join(" ")}`)
            .join("\n"),
      )
      .join("\n");

    assert.equal(
      results.violations.length,
      0,
      `${page} has accessibility violations:\n${summary}`,
    );
  });
}
