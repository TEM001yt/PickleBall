const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  court: { type: mongoose.Schema.Types.ObjectId, ref: "Court", required: true },
  bookingDate: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  slotKeys: { type: [String], required: true },
  durationHours: { type: Number, required: true, min: 1 },
  playerCount: { type: Number, required: true, min: 1, max: 4, default: 1 },
  totalAmount: { type: Number, required: true, min: 0 },
  amountPerPlayer: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Confirmed", "Cancelled"], default: "Confirmed" }
}, { timestamps: true });

bookingSchema.index({ court: 1, bookingDate: 1, status: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
