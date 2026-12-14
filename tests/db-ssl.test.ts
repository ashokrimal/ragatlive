import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { sslFor } from "@/server/db/client";

/**
 * MED-02 (#314): the pool must verify the server certificate. A managed host
 * without a shipped CA needs `PG_SSL_CA` or the explicit `PG_TLS_INSECURE=1`
 * opt-in, and the opt-in must be visible in the log.
 */

const ENV_KEYS = ["PG_SSL_CA", "PG_TLS_INSECURE"] as const;

afterEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
});

test("sslmode=disable turns TLS off", () => {
  assert.equal(sslFor("postgres://u:p@db.example.com/x?sslmode=disable"), false);
});

test("localhost without sslmode uses no TLS", () => {
  assert.equal(sslFor("postgres://u:p@localhost:5432/x"), false);
  assert.equal(sslFor("postgres://u:p@127.0.0.1:5432/x"), false);
});

test("a managed host verifies the certificate by default", () => {
  assert.deepEqual(sslFor("postgres://u:p@db.example.com/x"), {
    rejectUnauthorized: true,
  });
});

test("require and verify-full both verify the certificate", () => {
  assert.deepEqual(sslFor("postgres://u:p@db.example.com/x?sslmode=require"), {
    rejectUnauthorized: true,
  });
  assert.deepEqual(sslFor("postgres://u:p@db.example.com/x?sslmode=verify-full"), {
    rejectUnauthorized: true,
  });
});

test("a local host with sslmode=require still uses TLS", () => {
  assert.deepEqual(sslFor("postgres://u:p@localhost:5432/x?sslmode=require"), {
    rejectUnauthorized: true,
  });
});

test("PG_SSL_CA supplies the CA bundle for self-signed providers", () => {
  const pem = "-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----";
  process.env.PG_SSL_CA = pem;
  assert.deepEqual(sslFor("postgres://u:p@db.example.com/x?sslmode=require"), {
    rejectUnauthorized: true,
    ca: pem,
  });
});

test("PG_TLS_INSECURE=1 is the only way to skip verification", () => {
  process.env.PG_TLS_INSECURE = "1";
  assert.deepEqual(sslFor("postgres://u:p@db.example.com/x"), {
    rejectUnauthorized: false,
  });
});

test("an unparsable URL keeps verification on", () => {
  assert.deepEqual(sslFor("not a url"), { rejectUnauthorized: true });
});
