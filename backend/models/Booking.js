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
  bookWholeCourt: { type: Boolean, default: false },
  totalAmount: { type: Number, required: true, min: 0 },
  amountPerPlayer: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["Confirmed", "Cancelled"], default: "Confirmed" },
  paymentStatus: { type: String, enum: ["Paid", "Refunded", "Mock"], default: "Paid" },
  paymentMethod: { type: String, enum: ["Razorpay", "Mock"], default: "Razorpay" },
  razorpayOrderId: { type: String, trim: true },
  razorpayPaymentId: { type: String, trim: true },
  mockPaymentId: { type: String, trim: true },
  phone: { type: String, trim: true, default: "" },
  partnerPhone: { type: String, trim: true, default: "" },
  paidAmount: { type: Number, min: 0 },
  paidAt: { type: Date }
}, { timestamps: true });

bookingSchema.index({ court: 1, bookingDate: 1, status: 1 });
bookingSchema.index({ status: 1, paymentStatus: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
