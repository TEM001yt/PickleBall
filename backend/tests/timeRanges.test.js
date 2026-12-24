const test = require("node:test");
const assert = require("node:assert/strict");
const { overlapsTimeRange, isWeekdayCoachingTime } = require("../utils/timeRanges");

test("detects overlapping event and booking times but allows adjacent hours", () => {
  assert.equal(overlapsTimeRange("10:00", "12:00", "11:00", "13:00"), true);
  assert.equal(overlapsTimeRange("10:00", "11:00", "11:00", "12:00"), false);
  assert.equal(overlapsTimeRange("10:00", "12:00", "10:00", "12:00"), true);
});

test("restricts coaching only on weekdays from 5 PM to 6 PM", () => {
  assert.equal(isWeekdayCoachingTime("2026-12-28", "17:00", "18:00"), true);
  assert.equal(isWeekdayCoachingTime("2026-12-28", "16:00", "18:00"), true);
  assert.equal(isWeekdayCoachingTime("2026-12-26", "17:00", "18:00"), false);
  assert.equal(isWeekdayCoachingTime("2026-12-28", "18:00", "19:00"), false);
});
