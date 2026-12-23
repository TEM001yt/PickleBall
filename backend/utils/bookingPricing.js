const MAX_PLAYERS_PER_SLOT = 4;
const HOURLY_RATE = 600;

const getSlotPlayerCounts = bookings => {
  const counts = new Map();

  for (const booking of bookings) {
    const players = booking.bookWholeCourt
      ? MAX_PLAYERS_PER_SLOT
      : Number(booking.playerCount) || 1;
    for (const slotKey of booking.slotKeys || []) {
      counts.set(slotKey, (counts.get(slotKey) || 0) + players);
    }
  }

  return counts;
};

const canFitPlayers = (bookings, slotKeys, players, bookWholeCourt = false) => {
  const counts = getSlotPlayerCounts(bookings);
  const reservedPlayers = bookWholeCourt ? MAX_PLAYERS_PER_SLOT : players;
  return slotKeys.every(slotKey => (counts.get(slotKey) || 0) + reservedPlayers <= MAX_PLAYERS_PER_SLOT);
};

const calculateBookingShares = (bookings, hourlyRate = HOURLY_RATE) => {
  const rate = Number(hourlyRate) || HOURLY_RATE;
  const counts = getSlotPlayerCounts(bookings);
  const shares = new Map();

  for (const booking of bookings) {
    const players = Number(booking.playerCount) || 1;
    let totalAmount = (booking.slotKeys || []).reduce((total, slotKey) => {
      if (booking.bookWholeCourt) return total + rate;
      const playersInSlot = counts.get(slotKey) || 0;
      return total + (playersInSlot ? rate * players / playersInSlot : 0);
    }, 0);

    // Once a booking is paid, the amount actually charged stays locked even
    // if later joins/cancels would otherwise change its dynamic share.
    if (["Paid", "SUCCESS", "Mock"].includes(booking.paymentStatus) && Number(booking.paidAmount) > 0) {
      totalAmount = Number(booking.paidAmount);
    }

    const roundedTotal = Math.round((totalAmount + Number.EPSILON) * 100) / 100;
    shares.set(String(booking._id), {
      totalAmount: roundedTotal,
      amountPerPlayer: Math.round((roundedTotal / players + Number.EPSILON) * 100) / 100
    });
  }

  return shares;
};

const calculateBookingShare = (bookings, slotKeys, playerCount, hourlyRate = HOURLY_RATE, bookWholeCourt = false) => {
  const quoteId = Symbol("booking-quote");
  const quote = calculateBookingShares([
    ...bookings,
    { _id: quoteId, slotKeys, playerCount, bookWholeCourt }
  ], hourlyRate);
  return quote.get(String(quoteId)).totalAmount;
};

const isValidPaymentAmountPaise = amountInPaise =>
  Number.isInteger(amountInPaise) && amountInPaise >= 50;

module.exports = {
  MAX_PLAYERS_PER_SLOT,
  HOURLY_RATE,
  getSlotPlayerCounts,
  canFitPlayers,
  calculateBookingShares,
  calculateBookingShare,
  isValidPaymentAmountPaise
};
