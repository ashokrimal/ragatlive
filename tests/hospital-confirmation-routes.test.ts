import assert from "node:assert/strict";
import test from "node:test";

import { createRequest } from "../src/server/db";
import { createSessionValue } from "../src/server/auth/admin";
import {
  POST as issueRoute,
  DELETE as revokeRoute,
} from "../src/app/api/admin/hospital-confirmations/route";
import {
  GET as confirmGet,
  POST as confirmPost,
} from "../src/app/api/requests/[code]/confirm-hospital/route";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

async function seedRequest() {
  return createRequest({
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "URGENT",
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000099",
    requesterWaId: "+9779800000099",
    source: "WEB",
  });
}

test("admin issue route requires authorization", async () => {
  clearMemoryStore();
  const request = new Request("http://localhost:3000/api/admin/hospital-confirmations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "NOPE" }),
  });
  const response = await issueRoute(request);
  assert.equal(response.status, 401);
});

test("admin issue route returns a token for an active request", async () => {
  clearMemoryStore();
  process.env.ADMIN_EMAILS = "admin@example.com";
  process.env.REPORTS_SECRET = "secret";
  try {
    const seeded = await seedRequest();
    const session = createSessionValue("admin@example.com");
    const request = new Request("http://localhost:3000/api/admin/hospital-confirmations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `ragatlive_admin=${session}`,
      },
      body: JSON.stringify({ code: seeded.shortCode }),
    });
    const response = await issueRoute(request);
    assert.equal(response.status, 200);
    const data = (await response.json()) as { token: string; expiresAt: string };
    assert.ok(data.token.length >= 32);
    assert.ok(data.expiresAt);
  } finally {
    delete process.env.ADMIN_EMAILS;
    delete process.env.REPORTS_SECRET;
  }
});

test("public confirm route GET returns request summary", async () => {
  clearMemoryStore();
  const seeded = await seedRequest();
  const response = await confirmGet(
    new Request(`http://localhost:3000/api/requests/${seeded.shortCode}/confirm-hospital`),
    { params: Promise.resolve({ code: seeded.shortCode }) },
  );
  assert.equal(response.status, 200);
  const data = (await response.json()) as { shortCode: string; confirmed: boolean };
  assert.equal(data.shortCode, seeded.shortCode);
  assert.equal(data.confirmed, false);
});

test("public confirm route POST confirms with a valid token", async () => {
  clearMemoryStore();
  process.env.ADMIN_EMAILS = "admin@example.com";
  process.env.REPORTS_SECRET = "secret";
  try {
    const seeded = await seedRequest();
    const session = createSessionValue("admin@example.com");
    const issueResponse = await issueRoute(
      new Request("http://localhost:3000/api/admin/hospital-confirmations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `ragatlive_admin=${session}`,
        },
        body: JSON.stringify({ code: seeded.shortCode }),
      }),
    );
    const issued = (await issueResponse.json()) as { token: string };

    const response = await confirmPost(
      new Request(
        `http://localhost:3000/api/requests/${seeded.shortCode}/confirm-hospital`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: issued.token,
            name: "Dr. Sharma",
            role: "Consultant",
          }),
        },
      ),
      { params: Promise.resolve({ code: seeded.shortCode }) },
    );
    assert.equal(response.status, 200);
    const data = (await response.json()) as { ok: boolean };
    assert.equal(data.ok, true);

    const replay = await confirmPost(
      new Request(
        `http://localhost:3000/api/requests/${seeded.shortCode}/confirm-hospital`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: issued.token,
            name: "Dr. Sharma",
            role: "Consultant",
          }),
        },
      ),
      { params: Promise.resolve({ code: seeded.shortCode }) },
    );
    assert.equal(replay.status, 403);
  } finally {
    delete process.env.ADMIN_EMAILS;
    delete process.env.REPORTS_SECRET;
  }
});

test("public confirm route POST rejects a wrong token", async () => {
  clearMemoryStore();
  const seeded = await seedRequest();
  const response = await confirmPost(
    new Request(
      `http://localhost:3000/api/requests/${seeded.shortCode}/confirm-hospital`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: "wrong",
          name: "Dr. X",
          role: "Nurse",
        }),
      },
    ),
    { params: Promise.resolve({ code: seeded.shortCode }) },
  );
  assert.equal(response.status, 403);
});

test("admin revoke route clears the pending link", async () => {
  clearMemoryStore();
  process.env.ADMIN_EMAILS = "admin@example.com";
  process.env.REPORTS_SECRET = "secret";
  try {
    const seeded = await seedRequest();
    const session = createSessionValue("admin@example.com");
    const issueResponse = await issueRoute(
      new Request("http://localhost:3000/api/admin/hospital-confirmations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `ragatlive_admin=${session}`,
        },
        body: JSON.stringify({ code: seeded.shortCode }),
      }),
    );
    const issued = (await issueResponse.json()) as { token: string };

    const revokeResponse = await revokeRoute(
      new Request("http://localhost:3000/api/admin/hospital-confirmations", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          cookie: `ragatlive_admin=${session}`,
        },
        body: JSON.stringify({ code: seeded.shortCode }),
      }),
    );
    assert.equal(revokeResponse.status, 200);

    const confirmResponse = await confirmPost(
      new Request(
        `http://localhost:3000/api/requests/${seeded.shortCode}/confirm-hospital`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: issued.token,
            name: "Dr. X",
            role: "Nurse",
          }),
        },
      ),
      { params: Promise.resolve({ code: seeded.shortCode }) },
    );
    assert.equal(confirmResponse.status, 403);
  } finally {
    delete process.env.ADMIN_EMAILS;
    delete process.env.REPORTS_SECRET;
  }
});