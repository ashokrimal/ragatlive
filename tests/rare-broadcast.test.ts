import assert from "node:assert/strict";
import test from "node:test";

import { isRareBloodGroup } from "../src/shared/donor-reputation";

test("rare blood groups are identified", () => {
  assert.equal(isRareBloodGroup("A-"), true);
  assert.equal(isRareBloodGroup("B-"), true);
  assert.equal(isRareBloodGroup("AB-"), true);
  assert.equal(isRareBloodGroup("O-"), true);
  assert.equal(isRareBloodGroup("O+"), false);
  assert.equal(isRareBloodGroup("A+"), false);
  assert.equal(isRareBloodGroup(null), false);
});