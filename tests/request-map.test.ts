import assert from "node:assert/strict";
import test from "node:test";

import { DISTRICT_COORDINATES, NEPAL_MAP_BOUNDS } from "../src/data/nepal-district-coordinates";
import { NP_PACK } from "../src/data/countries/np";
import { DISTRICTS } from "../src/data/nepal-locations";
import {
  mapViewBox,
  nepalOutlinePoints,
  projectNepalPoint,
  requestMapMarkers,
} from "../src/shared/request-map";
import type { PublicRequest } from "../src/shared/types";

function request(
  shortCode: string,
  district: string,
  urgency: PublicRequest["urgency"] = "URGENT",
): PublicRequest {
  return {
    shortCode,
    bloodGroup: "O+",
    unitsNeeded: 2,
    urgency,
    patientName: null,
    hospitalName: "Test Hospital",
    city: "Test City",
    district,
    contactPhone: "+9779812345678",
    respondedDonors: 0,
    status: "ACTIVE",
    source: "WEB",
    notes: null,
    hospitalVerified: false,
    phoneVerified: false,
    createdAt: "2026-12-12T00:00:00.000Z",
    fulfilledAt: null,
    expiresAt: "2026-12-13T00:00:00.000Z",
  };
}

test("every district has a map coordinate", () => {
  for (const district of DISTRICTS) {
    assert.ok(
      DISTRICT_COORDINATES[district.name],
      `missing coordinates for ${district.name}`,
    );
  }
});

test("Nepal uses real district boundaries for every district", () => {
  const regions = NP_PACK.map?.regions ?? [];
  assert.equal(regions.length, DISTRICTS.length);
  assert.deepEqual(
    regions.map((region) => region.name).sort(),
    DISTRICTS.map((district) => district.name).sort(),
  );
  for (const region of regions) {
    assert.ok(region.path.split(" ").length >= 4, `short outline for ${region.name}`);
    assert.match(region.path, /^[\d.,\- ]+$/);
  }
});

test("Nepal coordinates project inside the map", () => {
  const view = mapViewBox("np");
  const northWest = projectNepalPoint(NEPAL_MAP_BOUNDS.maxLat, NEPAL_MAP_BOUNDS.minLng);
  const southEast = projectNepalPoint(NEPAL_MAP_BOUNDS.minLat, NEPAL_MAP_BOUNDS.maxLng);

  assert.deepEqual(northWest, { x: 0, y: 0 });
  assert.deepEqual(southEast, { x: view.width, y: view.height });
  assert.ok(view.width > view.height);
  assert.ok(nepalOutlinePoints().split(" ").length >= 3);
});

test("requests become pins without contact data", () => {
  const markers = requestMapMarkers([
    request("R1001", "Kathmandu", "CRITICAL"),
    request("R1002", "Kaski"),
  ]);

  assert.equal(markers.length, 2);
  assert.equal(markers[0].shortCode, "R1001");
  assert.equal(markers[0].urgency, "CRITICAL");
  assert.equal(markers[0].bloodGroup, "O+");
  assert.equal("contactPhone" in markers[0], false);
  assert.ok(markers[0].left >= 0 && markers[0].left <= 100);
  assert.ok(markers[0].top >= 0 && markers[0].top <= 100);
  assert.ok(markers[0].left > 55, "Kathmandu should sit in the east half");
  assert.ok(markers[1].left > 35 && markers[1].left < 55, "Kaski should sit near the centre-west");
});

test("pins in one district spread out and unknown districts are skipped", () => {
  const markers = requestMapMarkers([
    request("R2001", "Kathmandu"),
    request("R2002", "Kathmandu"),
    request("R2003", "Atlantis"),
  ]);

  assert.equal(markers.length, 2);
  assert.notDeepEqual(
    { left: markers[0].left, top: markers[0].top },
    { left: markers[1].left, top: markers[1].top },
  );
  assert.equal(markers.some((marker) => marker.shortCode === "R2003"), false);
});
