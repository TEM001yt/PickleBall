const test = require("node:test");
const assert = require("node:assert/strict");
const { canFitPlayers, calculateBookingShares, calculateBookingShare, getSlotPlayerCounts } = require("../utils/bookingPricing");

test("shares each court-hour fee across confirmed players", () => {
  const bookings = [
    { _id: "first", slotKeys: ["10:00"], playerCount: 1 },
    { _id: "group", slotKeys: ["10:00"], playerCount: 2 }
  ];

  const shares = calculateBookingShares(bookings);

  assert.deepEqual(shares.get("first"), { totalAmount: 200, amountPerPlayer: 200 });
  assert.deepEqual(shares.get("group"), { totalAmount: 400, amountPerPlayer: 200 });
  assert.equal([...shares.values()].reduce((total, share) => total + share.totalAmount, 0), 600);
});

test("quotes an empty slot at the full court rate and splits later joins", () => {
  const firstShare = calculateBookingShare([], ["10:00"], 1);
  const nextShare = calculateBookingShare([
    { _id: "first", slotKeys: ["10:00"], playerCount: 1 }
  ], ["10:00"], 1);

  assert.equal(firstShare, 600);
  assert.equal(nextShare, 300);
});

test("keeps a mock-paid booking share fixed as other players join", () => {
  const shares = calculateBookingShares([
    { _id: "mock", slotKeys: ["10:00"], playerCount: 1, paymentStatus: "Mock", paidAmount: 600 },
    { _id: "later", slotKeys: ["10:00"], playerCount: 1 }
  ]);

  assert.equal(shares.get("mock").totalAmount, 600);
  assert.equal(shares.get("later").totalAmount, 300);
});

test("checks capacity for every requested hour", () => {
  const bookings = [
    { slotKeys: ["10:00", "11:00"], playerCount: 2 },
    { slotKeys: ["10:00"], playerCount: 1 }
  ];

  assert.equal(canFitPlayers(bookings, ["10:00"], 1), true);
  assert.equal(canFitPlayers(bookings, ["10:00"], 2), false);
  assert.equal(canFitPlayers(bookings, ["10:00", "11:00"], 2), false);
  assert.deepEqual([...getSlotPlayerCounts(bookings)], [["10:00", 3], ["11:00", 2]]);
});

test("splits multi-hour bookings independently per hour", () => {
  const bookings = [
    { _id: "long", slotKeys: ["10:00", "11:00"], playerCount: 1 },
    { _id: "morning", slotKeys: ["10:00"], playerCount: 2 },
    { _id: "later", slotKeys: ["11:00"], playerCount: 1 }
  ];

  const shares = calculateBookingShares(bookings);

  assert.equal(shares.get("long").totalAmount, 500);
  assert.equal(shares.get("morning").totalAmount, 400);
  assert.equal(shares.get("later").totalAmount, 300);
  assert.equal([...shares.values()].reduce((total, share) => total + share.totalAmount, 0), 1200);
});
