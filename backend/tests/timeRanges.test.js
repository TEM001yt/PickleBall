const test = require("node:test");
const assert = require("node:assert/strict");
const { overlapsTimeRange, isCoachingBlocked } = require("../utils/timeRanges");

test("detects overlapping event and booking times but allows adjacent hours", () => {
  assert.equal(overlapsTimeRange("10:00", "12:00", "11:00", "13:00"), true);
  assert.equal(overlapsTimeRange("10:00", "11:00", "11:00", "12:00"), false);
  assert.equal(overlapsTimeRange("10:00", "12:00", "10:00", "12:00"), true);
});

const schedule = {
  courts: ["court1-id", "court2-id"],
  startTime: "17:00",
  endTime: "18:00"
};

test("blocks all scheduled courts during the coaching window", () => {
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "17:00", "18:00", []), true);
  assert.equal(isCoachingBlocked(schedule, "court2-id", "2026-12-28", "17:00", "18:00", []), true);
});

test("does not block courts outside the saved schedule", () => {
  assert.equal(isCoachingBlocked(schedule, "court3-id", "2026-12-28", "17:00", "18:00", []), false);
});

test("does not block outside the coaching window", () => {
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "16:00", "17:00", []), false);
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "18:00", "19:00", []), false);
});

test("unblocks scheduled courts on a cancel exception (default courts)", () => {
  const exceptions = [{ date: "2026-12-28", type: "cancel", courts: [], reason: "Coach unavailable" }];
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "17:00", "18:00", exceptions), false);
  assert.equal(isCoachingBlocked(schedule, "court2-id", "2026-12-28", "17:00", "18:00", exceptions), false);
});

test("unblocks only affected courts on a cancel exception with specific courts", () => {
  const exceptions = [{ date: "2026-12-28", type: "cancel", courts: ["court1-id"] }];
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "17:00", "18:00", exceptions), false);
  assert.equal(isCoachingBlocked(schedule, "court2-id", "2026-12-28", "17:00", "18:00", exceptions), true);
});

test("moves the coaching window on a change exception", () => {
  const exceptions = [{ date: "2026-12-28", type: "change", courts: ["court1-id"], startTime: "16:00", endTime: "17:00" }];
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "16:00", "17:00", exceptions), true);
  assert.equal(isCoachingBlocked(schedule, "court1-id", "2026-12-28", "17:00", "18:00", exceptions), false);
});
