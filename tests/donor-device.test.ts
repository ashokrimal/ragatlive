import assert from "node:assert/strict";
import test from "node:test";

import {
  DONOR_DEVICE_COOKIE,
  readCookie,
  signDonorDeviceToken,
  verifyDonorDeviceToken,
} from "../src/server/donor-device";

function withSecret<T>(secret: string | undefined, run: () => T): T {
  const previous = process.env.ALERT_SIGNING_SECRET;
  const previousCron = process.env.CRON_SECRET;
  if (secret === undefined) delete process.env.ALERT_SIGNING_SECRET;
  else process.env.ALERT_SIGNING_SECRET = secret;
  delete process.env.CRON_SECRET;
  try {
    return run();
  } finally {
    if (previous === undefined) delete process.env.ALERT_SIGNING_SECRET;
    else process.env.ALERT_SIGNING_SECRET = previous;
    if (previousCron === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousCron;
  }
}

test("a signed device token round-trips", () => {
  withSecret("device-test-secret", () => {
    const token = signDonorDeviceToken("donor-1", "+9779800000001");
    assert.ok(token);
    assert.deepEqual(verifyDonorDeviceToken(token), {
      donorId: "donor-1",
      phone: "+9779800000001",
    });
  });
});

test("a tampered or foreign token is rejected", () => {
  withSecret("device-test-secret", () => {
    const token = signDonorDeviceToken("donor-1", "+9779800000001")!;
    const [payload, signature] = token.split(".");
    assert.equal(
      verifyDonorDeviceToken(`${payload}.${signature.slice(0, -2)}xx`),
      null,
    );

    const foreign = withSecret("another-secret", () =>
      signDonorDeviceToken("donor-1", "+9779800000001"),
    )!;
    assert.equal(verifyDonorDeviceToken(foreign), null);
  });
});

test("claim is unavailable without a signing secret", () => {
  withSecret(undefined, () => {
    assert.equal(signDonorDeviceToken("donor-1", "+9779800000001"), null);
    assert.equal(verifyDonorDeviceToken("anything"), null);
  });
});

test("the cookie reader finds only the named cookie", () => {
  const request = new Request("https://ragat.live/donor", {
    headers: {
      cookie: `theme=light; ${DONOR_DEVICE_COOKIE}=abc.def; other=1`,
    },
  });
  assert.equal(readCookie(request), "abc.def");
  assert.equal(readCookie(request, "missing"), null);

  const empty = new Request("https://ragat.live/donor");
  assert.equal(readCookie(empty), null);
});
