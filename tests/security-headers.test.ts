import assert from "node:assert/strict";
import { test } from "node:test";

import nextConfig from "../next.config";

async function headerMap() {
  assert.ok(nextConfig.headers, "next.config must define headers()");
  const rules = await nextConfig.headers();
  const rule = rules.find((entry) => entry.source === "/:path*");
  assert.ok(rule, "the security headers must apply to every path");
  return new Map(rule.headers.map((header) => [header.key, header.value]));
}

test("every route gets the security headers", async () => {
  const headers = await headerMap();

  assert.match(
    headers.get("Strict-Transport-Security") ?? "",
    /max-age=63072000/,
  );
  assert.equal(
    headers.get("Referrer-Policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(headers.get("X-Frame-Options"), "DENY");
  assert.match(
    headers.get("Permissions-Policy") ?? "",
    /geolocation=\(self\)/,
  );
});

test("the CSP starts in report-only mode and allows the assets the site uses", async () => {
  const headers = await headerMap();
  const csp = headers.get("Content-Security-Policy-Report-Only");

  assert.ok(csp, "the CSP must use report-only mode first");
  assert.equal(
    headers.has("Content-Security-Policy"),
    false,
    "the CSP must not be enforced before the reports are clean",
  );
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /font-src 'self' data:/);
  assert.match(csp, /img-src 'self' data: blob: https:/);
  assert.match(csp, /worker-src 'self' blob:/);
  assert.match(csp, /manifest-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
});
