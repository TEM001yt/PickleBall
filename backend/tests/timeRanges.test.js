const test = require("node:test");
const assert = require("node:assert/strict");
const { overlapsTimeRange } = require("../utils/timeRanges");

test("detects overlapping event and booking times but allows adjacent hours", () => {
  assert.equal(overlapsTimeRange("10:00", "12:00", "11:00", "13:00"), true);
  assert.equal(overlapsTimeRange("10:00", "11:00", "11:00", "12:00"), false);
  assert.equal(overlapsTimeRange("10:00", "12:00", "10:00", "12:00"), true);
});
