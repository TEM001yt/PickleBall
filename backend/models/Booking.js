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
  status: { type: String, enum: ["Pending", "Confirmed", "Cancelled"], default: "Pending" },
  paymentStatus: { type: String, enum: ["PENDING", "PROCESSING", "SUCCESS", "FAILED", "REFUNDED", "Paid", "Refunded", "Mock"], default: "PENDING" },
  paymentMethod: { type: String, enum: ["Razorpay", "Mock", "Membership"], default: "Razorpay" },
  razorpayOrderId: { type: String, trim: true, unique: true, sparse: true },
  razorpayPaymentId: { type: String, trim: true, unique: true, sparse: true },
  razorpayRefundId: { type: String, trim: true, unique: true, sparse: true },
  refundStatus: { type: String, enum: ["NONE", "PENDING", "PROCESSED", "FAILED"], default: "NONE" },
  refundAmount: { type: Number, min: 0 },
  refundedAt: { type: Date },
  reservationExpiresAt: { type: Date },
  processingStartedAt: { type: Date },
  paymentFailedAt: { type: Date },
  webhookEvents: { type: [String], default: [] },
  smsNotificationSentAt: { type: Date },
  idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
  mockPaymentId: { type: String, trim: true },
  subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription", index: true },
  bookingType: { type: String, enum: ["Normal", "Membership"], default: "Normal" },
  membershipHoursDeducted: { type: Number, min: 0, default: 0 },
  membershipHoursRestored: { type: Boolean, default: false },
  phone: { type: String, trim: true, default: "" },
  partnerPhone: { type: String, trim: true, default: "" },
  paidAmount: { type: Number, min: 0 },
  paidAt: { type: Date }
}, { timestamps: true });

bookingSchema.index({ court: 1, bookingDate: 1, status: 1 });
bookingSchema.index({ status: 1, paymentStatus: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
