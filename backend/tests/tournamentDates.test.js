const test = require("node:test");
const assert = require("node:assert/strict");
const {
  dateRangesOverlap,
  eventBlocksBooking,
  getDatesInRange,
  getEventDateRange
} = require("../utils/tournamentDates");

test("inclusive date ranges enumerate every day and detect overlaps", () => {
  assert.deepEqual(getDatesInRange("2026-12-10", "2026-12-12"), [
    "2026-12-10",
    "2026-12-11",
    "2026-12-12"
  ]);
  assert.equal(dateRangesOverlap(
    { startDate: "2026-12-10", endDate: "2026-12-12" },
    { startDate: "2026-12-12", endDate: "2026-12-13" }
  ), true);
  assert.equal(dateRangesOverlap(
    { startDate: "2026-12-10", endDate: "2026-12-11" },
    { startDate: "2026-12-12", endDate: "2026-12-13" }
  ), false);
});

test("events block every slot on each selected date", () => {
  const event = { startDate: "2026-12-10", endDate: "2026-12-12" };

  assert.equal(eventBlocksBooking(event, "2026-12-10"), true);
  assert.equal(eventBlocksBooking(event, "2026-12-11"), true);
  assert.equal(eventBlocksBooking(event, "2026-12-13"), false);
});

test("existing single-date events also block the full date", () => {
  const event = { eventDate: "2026-12-10", startTime: "09:00", endTime: "11:00" };

  assert.deepEqual(getEventDateRange(event), {
    startDate: "2026-12-10",
    endDate: "2026-12-10"
  });
  assert.equal(eventBlocksBooking(event, "2026-12-10"), true);
  assert.equal(eventBlocksBooking(event, "2026-12-11"), false);
});

test("timed events block only overlapping slot hours", () => {
  const event = { startDate: "2026-12-10", endDate: "2026-12-10", startTime: "09:00", endTime: "12:00" };

  assert.equal(eventBlocksBooking(event, "2026-12-10", "08:00", "09:00"), false);
  assert.equal(eventBlocksBooking(event, "2026-12-10", "08:00", "10:00"), true);
  assert.equal(eventBlocksBooking(event, "2026-12-10", "09:00", "10:00"), true);
  assert.equal(eventBlocksBooking(event, "2026-12-10", "12:00", "13:00"), false);
  assert.equal(eventBlocksBooking(event, "2026-12-11", "09:00", "10:00"), false);
});
