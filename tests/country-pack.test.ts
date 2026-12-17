import assert from "node:assert/strict";
import { createElement } from "react";
import test from "node:test";

import {
  COUNTRY_PACKS,
  filterDistricts,
  getActiveCountryPack,
  getCountryPack,
  isCountryCode,
  listCountryPacks,
  maskPhoneForPack,
  normalizePhoneForPack,
  resolveDistrict,
} from "../src/data/countries";
import type { CountryPack } from "../src/data/countries/types";
import { DistrictPicker } from "../src/components/DistrictPicker";
import { memCreateRequest, memRegisterDonor } from "../src/server/db/memory";
import { maskPhone, normalizePhone, isValidPhoneInput } from "../src/shared/utils";

test("Nepal stays the default pack and behaves exactly as before", () => {
  assert.equal(getActiveCountryPack().code, "np");
  const np = getCountryPack("np");
  assert.equal(np.districts.length, 77);
  assert.deepEqual(np.provinces, [
    "Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim",
  ]);
  assert.equal(normalizePhone("+9779812345678"), "+9779812345678");
  assert.equal(normalizePhone("9812345678"), "+9779812345678");
  assert.equal(normalizePhone("09812345678"), "+9779812345678");
  assert.equal(normalizePhone("+919876543210", "np"), null);
  assert.equal(maskPhone("+9779812345678"), "+977 98******78");
  assert.equal(resolveDistrict("ktm", "np")?.name, "Kathmandu");
});

test("a second pack supplies its own districts to the picker", () => {
  const india = getCountryPack("in");
  assert.ok(india.districts.length > 0);
  assert.ok(india.provinces.includes("Maharashtra"));
  // filterDistricts is the exact filter DistrictPicker applies to a pack.
  const matches = filterDistricts("mum", "in");
  assert.deepEqual(matches.map((d) => d.name), ["Mumbai"]);
  assert.equal(filterDistricts("", "in").length, india.districts.length);
  assert.equal(
    filterDistricts("", "in").some((d) => d.name === "Kathmandu"),
    false,
  );
  assert.equal(resolveDistrict("bangalore", "in")?.name, "Bengaluru Urban");
  assert.equal(resolveDistrict("Kathmandu", "in"), undefined);
});

test("the district picker renders the second pack's districts", async () => {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM("<!doctype html><html><body><div></div></body></html>", {
    url: "http://localhost/",
  });
  const g = globalThis as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
  });
  g.IS_REACT_ACT_ENVIRONMENT = true;
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const host = dom.window.document.querySelector("div")!;
  const root = createRoot(host);
  try {
    await act(async () => {
      root.render(
        createElement(DistrictPicker, {
          value: "",
          onChange: () => undefined,
          countryCode: "in",
          placeholder: "District",
        }),
      );
    });
    const input = host.querySelector("input");
    assert.ok(input, "district picker should render an input");
    await act(async () => {
      input.dispatchEvent(
        new dom.window.FocusEvent("focusin", { bubbles: true }),
      );
    });
    const allButton = [...host.querySelectorAll("button")].find(
      (button) => button.textContent?.trim() === "All districts",
    );
    assert.ok(allButton, "All districts button should be shown");
    await act(async () => {
      allButton.dispatchEvent(
        new dom.window.MouseEvent("click", { bubbles: true }),
      );
    });
    assert.match(host.innerHTML, /Mumbai/);
    assert.doesNotMatch(host.innerHTML, /Kathmandu/);
  } finally {
    await act(async () => root.unmount());
  }
});

test("phone numbers validate and mask under each pack's own rules", () => {
  assert.equal(normalizePhoneForPack("9876543210", "in"), "+919876543210");
  assert.equal(normalizePhoneForPack("+91 98765 43210", "in"), "+919876543210");
  assert.equal(normalizePhoneForPack("09876543210", "in"), "+919876543210");
  assert.equal(normalizePhoneForPack("00919876543210", "in"), "+919876543210");
  assert.equal(normalizePhoneForPack("1234567890", "in"), null);
  assert.equal(normalizePhoneForPack("+9779812345678", "in"), null);
  assert.equal(isValidPhoneInput("9876543210", "in"), true);
  assert.equal(maskPhoneForPack("+919876543210", "in"), "+91 98******10");
  // Detection: an explicit foreign number still masks under its own pack.
  assert.equal(maskPhone("+919876543210"), "+91 98******10");
  assert.equal(normalizePhone("+919876543210"), "+919876543210");
});

test("a bare number that fails the active pack is not another country's", () => {
  // Nepal ("np") is the default active pack. These 10-digit numbers are
  // invalid for Nepal but valid national numbers for India; without an
  // explicit calling code they must not be reinterpreted as +91 numbers.
  assert.equal(normalizePhone("9999999999"), null);
  assert.equal(normalizePhone("9123456789"), null);
  assert.equal(isValidPhoneInput("9999999999"), false);
  assert.equal(isValidPhoneInput("9123456789"), false);
  // Explicit foreign calling codes still normalise via detection.
  assert.equal(normalizePhone("+919876543210"), "+919876543210");
  assert.equal(normalizePhone("00919876543210"), "+919876543210");
});

test("an unregistered synthetic pack works without registry changes", () => {
  const testPack: CountryPack = {
    code: "xx",
    name: "Testland",
    demonym: "Testlandian",
    defaultLanguage: "en",
    provinces: ["North"],
    districts: [
      { name: "Testville", province: "North", cities: ["Test City"], hospitals: ["Test Hospital"] },
    ],
    aliases: { tst: "Testville" },
    phone: {
      callingCode: "999",
      nationalLength: 9,
      trunkPrefix: "0",
      nationalPattern: /^9\d{8}$/,
      placeholderHint: "9XXXXXXXX",
      example: "+999912345678",
    },
    labels: { district: "District", province: "Province" },
  };
  assert.deepEqual(
    filterDistricts("test", testPack).map((d) => d.name),
    ["Testville"],
  );
  assert.equal(resolveDistrict("tst", testPack)?.name, "Testville");
  assert.equal(normalizePhoneForPack("912345678", testPack), "+999912345678");
  assert.equal(normalizePhoneForPack("812345678", testPack), null);
  assert.equal(maskPhoneForPack("+999912345678", testPack), "+999 91*****78");
});

test("registry resolves codes and falls back to the default pack", () => {
  assert.equal(isCountryCode("NP"), true);
  assert.equal(isCountryCode("in"), true);
  assert.equal(isCountryCode("xx"), false);
  assert.equal(getCountryPack("does-not-exist").code, "np");
  assert.deepEqual(
    listCountryPacks().map((p) => p.code).sort(),
    Object.keys(COUNTRY_PACKS).sort(),
  );
  const previous = process.env.NEXT_PUBLIC_COUNTRY_CODE;
  try {
    process.env.NEXT_PUBLIC_COUNTRY_CODE = "in";
    assert.equal(getActiveCountryPack().code, "in");
    process.env.NEXT_PUBLIC_COUNTRY_CODE = "bogus";
    assert.equal(getActiveCountryPack().code, "np");
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_COUNTRY_CODE;
    else process.env.NEXT_PUBLIC_COUNTRY_CODE = previous;
  }
});

test("records carry the country code, defaulting to the active pack", () => {
  const request = memCreateRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Kathmandu",
    district: "Kathmandu",
    contactPhone: "+9779812345678",
  });
  assert.equal(request.countryCode, "np");
  const indiaRequest = memCreateRequest({
    bloodGroup: "O+",
    hospitalName: "Test Hospital",
    city: "Mumbai",
    district: "Mumbai",
    contactPhone: "+919876543210",
    countryCode: "in",
  });
  assert.equal(indiaRequest.countryCode, "in");
  const donor = memRegisterDonor({
    name: "Test Donor",
    bloodGroup: "A+",
    phone: "+919876543210",
    city: "Mumbai",
    district: "Mumbai",
    countryCode: "in",
  });
  assert.equal(donor.countryCode, "in");
});
