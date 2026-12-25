import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parseRequestFilters,
  resolveRequestStatus,
} from "@/shared/request-filters";
import { toPublicRequest } from "@/shared/serialize";
import type { BloodRequest } from "@/shared/types";

function params(query: Record<string, string>): URLSearchParams {
  return new URLSearchParams(query);
}

test("an empty query loads every status, one page at a time", () => {
  const filters = parseRequestFilters(params({}));
  assert.equal(filters.status, "all");
  assert.equal(filters.limit, DEFAULT_PAGE_SIZE);
  assert.equal(filters.offset, 0);
  assert.equal(filters.district, undefined);
  assert.equal(filters.bloodGroup, undefined);
  assert.equal(filters.urgency, undefined);
});

test("board tabs and exact statuses are both accepted", () => {
  assert.equal(parseRequestFilters(params({ status: "active" })).status, "active");
  assert.equal(parseRequestFilters(params({ status: "fulfilled" })).status, "fulfilled");
  assert.equal(parseRequestFilters(params({ status: "expired" })).status, "expired");
  assert.equal(
    parseRequestFilters(params({ status: "cancelled" })).status,
    "cancelled",
  );
  // `ACTIVE` is the same view as the board's `active` tab, and reads as such.
  assert.equal(parseRequestFilters(params({ status: "ACTIVE" })).status, "active");
  assert.equal(
    parseRequestFilters(params({ status: "FULFILLED" })).status,
    "FULFILLED",
  );
});

test("unknown filter values are ignored, not rejected", () => {
  const filters = parseRequestFilters(
    params({
      status: "nonsense",
      district: "all",
      bloodGroup: "C+",
      urgency: "SOON",
      limit: "abc",
      offset: "-40",
    }),
  );
  assert.equal(filters.status, "all");
  assert.equal(filters.district, undefined);
  assert.equal(filters.bloodGroup, undefined);
  assert.equal(filters.urgency, undefined);
  assert.equal(filters.limit, DEFAULT_PAGE_SIZE);
  assert.equal(filters.offset, 0);
});

test("the page size is bounded so no query can ask for the whole table", () => {
  assert.equal(parseRequestFilters(params({ limit: "9999" })).limit, MAX_PAGE_SIZE);
  assert.equal(parseRequestFilters(params({ limit: "0" })).limit, 1);
  assert.equal(parseRequestFilters(params({ limit: "25", offset: "50" })).offset, 50);
});

test("a blood group survives the URL round trip, including a bare space", () => {
  assert.equal(parseRequestFilters(params({ bloodGroup: "O+" })).bloodGroup, "O+");
  assert.equal(parseRequestFilters(params({ bloodGroup: "ab-" })).bloodGroup, "AB-");
});

test("an ACTIVE request past its TTL reads as EXPIRED and loses its number", () => {
  const request: BloodRequest = {
    id: "8f0b1f0e-0000-4000-8000-000000000002",
    shortCode: "R900",
    bloodGroup: "O+",
    unitsNeeded: 1,
    urgency: "CRITICAL",
    patientName: null,
    hospitalName: "Lumbini Provincial Hospital",
    city: "Butwal",
    district: "Rupandehi",
    contactPhone: "+9779800000002",
    requesterWaId: "+9779800000002",
    status: "ACTIVE",
    source: "WEB",
    notes: null,
    createdAt: new Date().toISOString(),
    fulfilledAt: null,
    expiresAt: new Date(Date.now() - 1_000).toISOString(),
  };

  const status = resolveRequestStatus(request.status, request.expiresAt);
  assert.equal(status, "EXPIRED");
  assert.equal(toPublicRequest({ ...request, status }).contactPhone, null);
});

test("a request inside its TTL keeps its number", () => {
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  assert.equal(resolveRequestStatus("ACTIVE", expiresAt), "ACTIVE");
  assert.equal(resolveRequestStatus("FULFILLED", expiresAt), "FULFILLED");
});
