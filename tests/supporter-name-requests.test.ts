import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { POST as postRequest } from "../src/app/api/supporter-name-requests/route";
import {
  GET as getQueue,
  PATCH as patchQueue,
} from "../src/app/api/admin/supporter-name-requests/route";
import {
  addSponsorReport,
  addSupporterNameRequest,
  approveSponsorReport,
  doneSupporterNameRequest,
  listApprovedSupporters,
  listSupporterNameRequests,
} from "../src/server/db";
import { resetRateLimitClient } from "../src/server/rate-limit";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
  resetRateLimitClient();
}

function requestApi(ip: string, body: unknown) {
  return new Request("http://localhost:3000/api/supporter-name-requests", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function read(relativePath: string): Promise<string> {
  return readFile(path.join(process.cwd(), relativePath), "utf8");
}

test("a name request stays pending and does not change the wall by itself", async () => {
  clearMemoryStore();
  const report = await addSponsorReport({
    method: "esewa",
    amount: 500,
    donorName: "Sita Gurung",
    reportedOn: "2026-12-10",
  });
  await approveSponsorReport(report.id);
  assert.equal((await listApprovedSupporters())[0]?.name, "Sita Gurung");

  const request = await addSupporterNameRequest({
    currentName: "Sita Gurung",
    newName: null,
    reason: "Please remove my name.",
  });
  assert.equal(request.status, "PENDING");
  assert.equal((await listSupporterNameRequests("PENDING")).length, 1);
  assert.equal((await listApprovedSupporters())[0]?.name, "Sita Gurung");

  assert.equal(await doneSupporterNameRequest(request.id), true);
  assert.equal((await listSupporterNameRequests("PENDING")).length, 0);
  assert.equal((await listSupporterNameRequests("DONE")).length, 1);
  assert.equal(await doneSupporterNameRequest(request.id), false);
});

test("the public route validates the name, new name and reason", async () => {
  clearMemoryStore();

  const badJson = await postRequest(requestApi("198.51.100.10", "not json"));
  assert.equal(badJson.status, 400);

  for (const body of [
    {},
    { name: "   " },
    { name: "x".repeat(61) },
    { name: "Hari B.", newName: "y".repeat(61) },
    { name: "Hari B.", reason: "z".repeat(201) },
    { name: "Hari B.", newName: "Hari B." },
  ]) {
    const res = await postRequest(requestApi("198.51.100.11", body));
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal((await listSupporterNameRequests()).length, 0);

  const removal = await postRequest(
    requestApi("198.51.100.12", {
      name: "Hari B.",
      reason: "I changed my mind.",
    }),
  );
  assert.equal(removal.status, 201);
  const removalBody = (await removal.json()) as { ok: boolean; id: string };
  assert.equal(removalBody.ok, true);

  const change = await postRequest(
    requestApi("198.51.100.13", {
      name: "Hari B.",
      newName: "Hari Bahadur",
      reason: "Use my full name.",
    }),
  );
  assert.equal(change.status, 201);

  const pending = await listSupporterNameRequests("PENDING");
  assert.equal(pending.length, 2);
  const changed = pending.find((item) => item.id !== removalBody.id);
  assert.ok(changed);
  assert.equal(changed.currentName, "Hari B.");
  assert.equal(changed.newName, "Hari Bahadur");
  assert.equal(changed.reason, "Use my full name.");
  const removed = pending.find((item) => item.id === removalBody.id);
  assert.equal(removed?.newName, null);
  assert.equal(removed?.reason, "I changed my mind.");
  assert.equal((await listApprovedSupporters()).length, 0);
});

test("the public route rate-limits one connection", async () => {
  clearMemoryStore();
  let last = 0;
  for (let i = 0; i < 11; i++) {
    const res = await postRequest(
      requestApi("198.51.100.20", {
        name: "Hari B.",
        reason: "Please remove.",
      }),
    );
    last = res.status;
  }
  assert.equal(last, 429);
});

test("the owner queue needs the secret and can mark a request done", async () => {
  clearMemoryStore();
  const previous = process.env.REPORTS_SECRET;
  process.env.REPORTS_SECRET = "test-secret";
  try {
    const request = await addSupporterNameRequest({
      currentName: "Champion Donor",
      newName: "Champion D.",
      reason: "Shorten my name.",
    });

    const noAuth = await getQueue(
      new Request("http://localhost:3000/api/admin/supporter-name-requests"),
    );
    assert.equal(noAuth.status, 401);

    const list = await getQueue(
      new Request("http://localhost:3000/api/admin/supporter-name-requests", {
        headers: { authorization: "Bearer test-secret" },
      }),
    );
    assert.equal(list.status, 200);
    const queue = (await list.json()) as {
      pending: { id: string; currentName: string }[];
      done: { id: string }[];
    };
    assert.equal(queue.pending.length, 1);
    assert.equal(queue.pending[0].id, request.id);
    assert.equal(queue.done.length, 0);

    const patch = (action: string) =>
      patchQueue(
        new Request("http://localhost:3000/api/admin/supporter-name-requests", {
          method: "PATCH",
          headers: {
            "content-type": "application/json",
            authorization: "Bearer test-secret",
          },
          body: JSON.stringify({ id: request.id, action }),
        }),
      );

    assert.equal((await patch("done")).status, 200);
    assert.equal((await patch("done")).status, 404);
    assert.equal((await patch("explode")).status, 400);
    assert.equal((await listSupporterNameRequests("PENDING")).length, 0);
    assert.equal((await listSupporterNameRequests("DONE")).length, 1);

    const noSecret = await getQueue(
      new Request("http://localhost:3000/api/admin/supporter-name-requests", {
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    assert.equal(noSecret.status, 401);
  } finally {
    if (previous === undefined) delete process.env.REPORTS_SECRET;
    else process.env.REPORTS_SECRET = previous;
  }
});

test("the support page, privacy policy and team guide link the request route", async () => {
  const support = await read("src/components/SupportPageClient.tsx");
  const privacy = await read("src/app/privacy-policy/page.tsx");
  const team = await read("docs/team.md");

  assert.match(support, /import \{ SupporterNameRequestForm \}/);
  assert.match(support, /id="name-request"/);
  assert.match(support, /s\.nameRequestTitle/);
  assert.match(support, /<SupporterNameRequestForm \/>/);
  assert.match(support, /window\.location\.hash !== "#name-request"/);
  assert.match(privacy, /\/support#name-request/);
  assert.match(privacy, /3 working days/);
  assert.match(team, /\/support#name-request/);
  assert.match(team, /\/api\/admin\/supporter-name-requests/);
  assert.match(team, /3 working days/);
});
