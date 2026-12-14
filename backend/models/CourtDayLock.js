const mongoose = require("mongoose");

const courtDayLockSchema = new mongoose.Schema({
  court: { type: mongoose.Schema.Types.ObjectId, ref: "Court", required: true },
  bookingDate: { type: String, required: true },
  version: { type: Number, default: 0 }
});

courtDayLockSchema.index({ court: 1, bookingDate: 1 }, { unique: true });

module.exports = mongoose.model("CourtDayLock", courtDayLockSchema);
