import assert from "node:assert/strict";
import test from "node:test";

import { buildAvailabilityIcs } from "../src/shared/availability";

test("buildAvailabilityIcs emits a weekly calendar event", () => {
  const ics = buildAvailabilityIcs([{ day: 1, start: "09:00", end: "17:00" }]);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO/);
  assert.match(ics, /DTSTART;TZID=Asia\/Kathmandu:/);
});