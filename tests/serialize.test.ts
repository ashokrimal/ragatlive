import assert from "node:assert/strict";
import test from "node:test";
import { toPublicRequest } from "@/shared/serialize";
import type { BloodRequest, RequestStatus } from "@/shared/types";

const activeRequest: BloodRequest = {
  id: "8f0b1f0e-0000-4000-8000-000000000001",
  shortCode: "R482",
  bloodGroup: "O+",
  unitsNeeded: 2,
  urgency: "CRITICAL",
  patientName: "Sita Sharma",
  hospitalName: "Lumbini Provincial Hospital",
  city: "Butwal",
  district: "Rupandehi",
  contactPhone: "+9779800000001",
  requesterWaId: "+9779800000001",
  status: "ACTIVE",
  source: "WEB",
  notes: "Bring donor card",
  createdAt: "2026-12-01T00:00:00.000Z",
  fulfilledAt: null,
  expiresAt: "2026-12-02T00:00:00.000Z",
};

test("ACTIVE requests keep the contactPhone and return public fields without private ids", () => {
  const pub = toPublicRequest(activeRequest);
  assert.equal(pub.contactPhone, "+977 98******01");
  assert.equal(pub.shortCode, "R482");
  assert.equal(pub.bloodGroup, "O+");
  assert.equal(pub.component, "WHOLE_BLOOD");
  assert.equal(pub.unitsNeeded, 2);
  assert.equal(pub.urgency, "CRITICAL");
  assert.equal(pub.patientName, "Sita Sharma");
  assert.equal(pub.hospitalName, "Lumbini Provincial Hospital");
  assert.equal(pub.city, "Butwal");
  assert.equal(pub.district, "Rupandehi");
  assert.equal(pub.status, "ACTIVE");
  assert.equal(pub.source, "WEB");
  assert.equal(pub.notes, "Bring donor card");
  assert.equal(pub.createdAt, activeRequest.createdAt);
  assert.equal(pub.fulfilledAt, null);
  assert.equal(pub.expiresAt, activeRequest.expiresAt);
  assert.equal("id" in pub, false);
  assert.equal("requesterWaId" in pub, false);
});

for (const status of ["FULFILLED", "EXPIRED", "CANCELLED"] as const satisfies readonly RequestStatus[]) {
  test(`${status} requests hide contactPhone while preserving other public fields`, () => {
    const closed: BloodRequest = {
      ...activeRequest,
      status,
      fulfilledAt: status === "FULFILLED" ? "2026-12-01T06:00:00.000Z" : null,
    };
    const pub = toPublicRequest(closed);
    assert.equal(pub.contactPhone, null);
    assert.equal(pub.shortCode, "R482");
    assert.equal(pub.bloodGroup, "O+");
    assert.equal(pub.hospitalName, "Lumbini Provincial Hospital");
    assert.equal(pub.city, "Butwal");
    assert.equal(pub.district, "Rupandehi");
    assert.equal(pub.status, status);
    assert.equal("id" in pub, false);
    assert.equal("requesterWaId" in pub, false);
  });
}
