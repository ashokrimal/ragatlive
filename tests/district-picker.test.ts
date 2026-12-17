import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";

import { getCountryPack } from "../src/data/countries";
import { nearestDistrict } from "../src/shared/district-nearby";
import {
  DistrictPicker,
  RECENT_DISTRICT_LIMIT,
  recentDistrictKey,
} from "../src/components/DistrictPicker";
import { dictionaries } from "../src/shared/i18n";

async function setupDom() {
  const { JSDOM } = await import("jsdom");
  const dom = new JSDOM(
    "<!doctype html><html><body><div></div></body></html>",
    { url: "http://localhost/" },
  );
  const g = globalThis as Record<string, unknown>;
  g.window = dom.window;
  g.document = dom.window.document;
  Object.defineProperty(globalThis, "navigator", {
    value: dom.window.navigator,
    configurable: true,
  });
  g.IS_REACT_ACT_ENVIRONMENT = true;
  return dom;
}

async function mountPicker(
  dom: Awaited<ReturnType<typeof setupDom>>,
  onChange: (value: string) => void,
) {
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const host = dom.window.document.querySelector("div")!;
  const root = createRoot(host);
  await act(async () => {
    root.render(
      createElement(DistrictPicker, {
        value: "",
        onChange,
        placeholder: "District",
        countryCode: "np",
      }),
    );
  });
  return { act, root, host };
}

function findButton(host: Element, text: string): HTMLButtonElement | undefined {
  return ([...host.querySelectorAll("button")] as HTMLButtonElement[]).find(
    (button) => button.textContent?.trim() === text,
  );
}

test("the nearest district is picked from known coordinates", () => {
  const np = getCountryPack("np");
  assert.equal(nearestDistrict(27.7172, 85.324, np), "Kathmandu");
  assert.equal(nearestDistrict(28.2096, 83.9856, np), "Kaski");
});

test("a pack without coordinates has no nearest district", () => {
  const np = getCountryPack("np");
  const empty = { ...np, map: undefined, districtCentroids: undefined };
  assert.equal(nearestDistrict(27.7172, 85.324, empty), null);
});

test("a returning user sees a recent district and picks it in one tap", async () => {
  const dom = await setupDom();
  dom.window.localStorage.setItem(
    recentDistrictKey("np"),
    JSON.stringify(["Kaski", "Lalitpur"]),
  );
  const picked: string[] = [];
  const { act, root, host } = await mountPicker(dom, (value) => picked.push(value));
  try {
    const input = host.querySelector("input")!;
    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    const recent = findButton(host, "Kaski");
    assert.ok(recent, "recent district should be a button");
    await act(async () => {
      recent.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.equal(picked.at(-1), "Kaski");
    assert.equal(
      JSON.parse(dom.window.localStorage.getItem(recentDistrictKey("np")) ?? "[]")[0],
      "Kaski",
    );
    assert.ok(RECENT_DISTRICT_LIMIT >= 1 && RECENT_DISTRICT_LIMIT <= 5);
  } finally {
    await act(async () => root.unmount());
  }
});

test("Near me asks for location only after a tap and picks the nearest district", async () => {
  const dom = await setupDom();
  let calls = 0;
  Object.defineProperty(dom.window.navigator, "geolocation", {
    value: {
      getCurrentPosition: (
        success: (position: { coords: { latitude: number; longitude: number } }) => void,
      ) => {
        calls += 1;
        success({ coords: { latitude: 27.7172, longitude: 85.324 } });
      },
    },
    configurable: true,
  });
  const picked: string[] = [];
  const { act, root, host } = await mountPicker(dom, (value) => picked.push(value));
  try {
    assert.equal(calls, 0, "location must not be requested on page load");
    const input = host.querySelector("input")!;
    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    assert.equal(calls, 0, "opening the picker must not request location");
    const nearMe = findButton(host, "Near me");
    assert.ok(nearMe, "Near me button should be shown");
    await act(async () => {
      nearMe.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.equal(calls, 1);
    assert.equal(picked.at(-1), "Kathmandu");
  } finally {
    await act(async () => root.unmount());
  }
});

test("a refused location shows a clear message and keeps the list usable", async () => {
  const dom = await setupDom();
  Object.defineProperty(dom.window.navigator, "geolocation", {
    value: {
      getCurrentPosition: (
        _success: () => void,
        failure: () => void,
      ) => failure(),
    },
    configurable: true,
  });
  const { act, root, host } = await mountPicker(dom, () => undefined);
  try {
    const input = host.querySelector("input")!;
    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    const nearMe = findButton(host, "Near me")!;
    await act(async () => {
      nearMe.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.match(host.textContent ?? "", /Could not get your location/);
    assert.ok(findButton(host, "All districts"));
  } finally {
    await act(async () => root.unmount());
  }
});

test("the full list stays behind All districts and the search box", async () => {
  const dom = await setupDom();
  const { act, root, host } = await mountPicker(dom, () => undefined);
  try {
    const input = host.querySelector("input") as HTMLInputElement;
    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    assert.doesNotMatch(host.textContent ?? "", /Achham/);
    const all = findButton(host, "All districts");
    assert.ok(all);
    await act(async () => {
      all.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.match(host.textContent ?? "", /Achham/);

    const setter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    )!.set!;
    await act(async () => {
      setter.call(input, "kaski");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.match(host.textContent ?? "", /Kaski/);
    assert.doesNotMatch(host.textContent ?? "", /Achham/);
  } finally {
    await act(async () => root.unmount());
  }
});

test("the picker text is in English and Nepali", async () => {
  for (const lang of ["en", "ne"] as const) {
    const dict = dictionaries[lang].districtPicker;
    for (const value of [
      dict.nearMe,
      dict.locating,
      dict.recent,
      dict.allDistricts,
      dict.searchHint,
      dict.noMatches,
      dict.locationError,
      dict.locationUnsupported,
    ]) {
      assert.ok(value.trim().length > 0, `${lang} districtPicker key is empty`);
    }
  }
  const picker = await readFile(
    path.join(process.cwd(), "src/components/DistrictPicker.tsx"),
    "utf8",
  );
  assert.doesNotMatch(picker, /"Near me"|"All districts"|"No matches"/);
  assert.match(picker, /t\.districtPicker\.nearMe/);
});
