const CourtDayLock = require("../models/CourtDayLock");

const ensureCourtDayLock = async (court, bookingDate) => {
  try {
    await CourtDayLock.updateOne(
      { court, bookingDate },
      { $setOnInsert: { court, bookingDate, version: 0 } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
};

const acquireCourtDayLock = async (court, bookingDate, session) => {
  await CourtDayLock.updateOne(
    { court, bookingDate },
    { $inc: { version: 1 } },
    { session }
  );
};

module.exports = { ensureCourtDayLock, acquireCourtDayLock };
