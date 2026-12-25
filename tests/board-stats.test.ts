import assert from "node:assert/strict";
import test from "node:test";

import {
  createRequest,
  getStats,
  listRequests,
  setRequestStatus,
} from "../src/server/db";

function clearMemoryStore() {
  (globalThis as unknown as { __ragatLiveMemoryDb?: unknown }).__ragatLiveMemoryDb =
    undefined;
}

test("status tabs add up to the All count when a request is cancelled", async () => {
  clearMemoryStore();
  const base = {
    bloodGroup: "O+" as const,
    unitsNeeded: 1,
    urgency: "URGENT" as const,
    hospitalName: "Bir Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
  };

  await createRequest({ ...base, contactPhone: "+9779800000801" });
  const fulfilled = await createRequest({
    ...base,
    contactPhone: "+9779800000802",
  });
  await setRequestStatus(fulfilled.shortCode, "FULFILLED");
  const cancelled = await createRequest({
    ...base,
    contactPhone: "+9779800000803",
  });
  await setRequestStatus(cancelled.shortCode, "CANCELLED");

  const stats = await getStats();
  assert.equal(stats.activeRequests, 1);
  assert.equal(stats.fulfilledTotal, 1);
  assert.equal(stats.expiredRequests, 0);
  assert.equal(stats.cancelledRequests, 1);
  assert.equal(
    stats.activeRequests +
      stats.fulfilledTotal +
      stats.expiredRequests +
      stats.cancelledRequests,
    stats.activeRequests + stats.closedRequests,
  );

  const cancelledPage = await listRequests({
    status: "cancelled",
    limit: 60,
    offset: 0,
  });
  assert.equal(cancelledPage.total, 1);
  assert.equal(cancelledPage.requests[0]?.shortCode, cancelled.shortCode);

  const allPage = await listRequests({ status: "all", limit: 60, offset: 0 });
  assert.equal(allPage.total, stats.activeRequests + stats.closedRequests);
});
