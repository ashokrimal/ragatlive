import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";

import { HOSPITAL_SUGGESTION_LIMIT, HospitalPicker } from "../src/components/HospitalPicker";
import { dictionaries } from "../src/shared/i18n";

async function setupDom() {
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
  return dom;
}

test("tapping the hospital field offers district hospitals as buttons", async () => {
  const dom = await setupDom();
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const host = dom.window.document.querySelector("div")!;
  const root = createRoot(host);
  const picked: string[] = [];
  try {
    await act(async () => {
      root.render(
        createElement(HospitalPicker, {
          hospitals: ["Bir Hospital", "Teaching Hospital", "Patan Hospital"],
          value: "",
          onChange: (value: string) => picked.push(value),
          placeholder: "Hospital",
          noMatchesLabel: "No matches",
        }),
      );
    });
    const input = host.querySelector("input");
    assert.ok(input, "hospital picker should render an input");
    assert.equal(host.querySelector("datalist"), null);
    assert.equal(host.querySelectorAll("button").length, 0);

    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    const buttons = [...host.querySelectorAll("button")];
    assert.deepEqual(
      buttons.map((button) => button.textContent),
      ["Bir Hospital", "Teaching Hospital", "Patan Hospital"],
    );

    await act(async () => {
      buttons[1].dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    });
    assert.equal(picked.at(-1), "Teaching Hospital");
  } finally {
    await act(async () => root.unmount());
  }
});

test("the suggestion list stays short", async () => {
  const dom = await setupDom();
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const host = dom.window.document.querySelector("div")!;
  const root = createRoot(host);
  try {
    const many = Array.from({ length: 20 }, (_, index) => `Hospital ${index + 1}`);
    await act(async () => {
      root.render(
        createElement(HospitalPicker, {
          hospitals: many,
          value: "",
          onChange: () => undefined,
          noMatchesLabel: "No matches",
        }),
      );
    });
    const input = host.querySelector("input")!;
    await act(async () => {
      input.dispatchEvent(new dom.window.FocusEvent("focusin", { bubbles: true }));
    });
    const buttons = host.querySelectorAll("button");
    assert.equal(buttons.length, HOSPITAL_SUGGESTION_LIMIT);
    assert.ok(HOSPITAL_SUGGESTION_LIMIT <= 10);
  } finally {
    await act(async () => root.unmount());
  }
});

test("a typed hospital that is not in the list is passed through", async () => {
  const dom = await setupDom();
  const { act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const host = dom.window.document.querySelector("div")!;
  const root = createRoot(host);
  const picked: string[] = [];
  try {
    await act(async () => {
      root.render(
        createElement(HospitalPicker, {
          hospitals: ["Bir Hospital"],
          value: "",
          onChange: (value: string) => picked.push(value),
          noMatchesLabel: "No matches. You can type any hospital name.",
        }),
      );
    });
    const input = host.querySelector("input")!;
    const setter = Object.getOwnPropertyDescriptor(
      dom.window.HTMLInputElement.prototype,
      "value",
    )!.set!;
    await act(async () => {
      setter.call(input, "Community Clinic");
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
    assert.equal(picked.at(-1), "Community Clinic");
    assert.match(host.innerHTML, /No matches\. You can type any hospital name\./);
  } finally {
    await act(async () => root.unmount());
  }
});

test("the request form uses HospitalPicker instead of a datalist", async () => {
  const form = await readFile(
    path.join(process.cwd(), "src/components/RequestForm.tsx"),
    "utf8",
  );
  assert.match(form, /<HospitalPicker/);
  assert.match(form, /hospitals=\{hospitalOptions\}/);
  assert.match(form, /t\.requestForm\.hospitalNoMatches/);
  assert.doesNotMatch(form, /<datalist/);

  for (const lang of ["en", "ne"] as const) {
    const dict = dictionaries[lang];
    assert.ok(
      dict.requestForm.hospitalNoMatches.trim().length > 0,
      `${lang} hospitalNoMatches missing`,
    );
  }
});
