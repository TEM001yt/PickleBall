const test = require("node:test");
const assert = require("node:assert/strict");
const { canFitPlayers, calculateBookingShares, calculateBookingShare, getSlotPlayerCounts, isValidPaymentAmountPaise } = require("../utils/bookingPricing");

test("allows a 50-paise payment and rejects smaller amounts", () => {
  assert.equal(isValidPaymentAmountPaise(50), true);
  assert.equal(isValidPaymentAmountPaise(49), false);
  assert.equal(isValidPaymentAmountPaise(100), true);
});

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

test("whole-court bookings reserve all four spots for two players", () => {
  const booking = {
    _id: "whole-court",
    slotKeys: ["10:00"],
    playerCount: 2,
    bookWholeCourt: true
  };

  assert.deepEqual([...getSlotPlayerCounts([booking])], [["10:00", 4]]);
  assert.equal(canFitPlayers([], ["10:00"], 2, true), true);
  assert.equal(canFitPlayers([{ slotKeys: ["10:00"], playerCount: 1 }], ["10:00"], 2, true), false);
  assert.equal(canFitPlayers([booking], ["10:00"], 1), false);
});

test("whole-court bookings charge the full court rate and split it between the two players", () => {
  const wholeCourtShare = calculateBookingShare([], ["10:00"], 2, 600, true);
  const shares = calculateBookingShares([
    { _id: "whole-court", slotKeys: ["10:00"], playerCount: 2, bookWholeCourt: true }
  ]);

  assert.equal(wholeCourtShare, 600);
  assert.deepEqual(shares.get("whole-court"), { totalAmount: 600, amountPerPlayer: 300 });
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
