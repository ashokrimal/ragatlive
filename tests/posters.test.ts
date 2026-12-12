import assert from "node:assert/strict";
import test from "node:test";

import {
  posterDistrict,
  posterQrSvg,
  posterTarget,
} from "../src/features/posters";

test("the poster only accepts a real district", () => {
  assert.equal(posterDistrict("Kathmandu"), "Kathmandu");
  assert.equal(posterDistrict("  Kaski  "), "Kaski");
  assert.equal(posterDistrict("Atlantis"), null);
  assert.equal(posterDistrict(undefined), null);
});

test("the poster target prefills the chosen district", () => {
  assert.equal(posterTarget("request", "Kathmandu"), "/request?district=Kathmandu");
  assert.equal(
    posterTarget("request", "Rupandehi"),
    "/request?district=Rupandehi",
  );
  assert.equal(posterTarget("request", null), "/request");
  assert.equal(posterTarget("donor", "Kaski"), "/donor?district=Kaski");
  assert.equal(posterTarget("donor", null), "/donor");
});

test("the QR is an SVG with a high-error-correction pattern", () => {
  const svg = posterQrSvg("https://ragatlive.vercel.app/request?district=Kaski");
  assert.match(svg, /^<svg/);
  assert.match(svg, /<path/);
  assert.ok(svg.length > 500);
});
