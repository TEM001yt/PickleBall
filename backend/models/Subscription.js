const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  planType: { type: String, enum: ["adult", "student"], required: true },
  amount: { type: Number, required: true, min: 0 },
  duration: { type: Number, required: true, min: 1 },
  startDate: { type: Date },
  expiryDate: { type: Date },
  totalHours: { type: Number, required: true, min: 0 },
  remainingHours: { type: Number, required: true, min: 0 },
  studentIdDocument: { type: String, default: "" },
  verificationStatus: {
    type: String,
    enum: ["not_required", "pending", "approved", "rejected"],
    default: "not_required"
  },
  paymentStatus: {
    type: String,
    enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED"],
    default: "PENDING"
  },
  razorpayOrderId: { type: String, trim: true, unique: true, sparse: true },
  razorpayPaymentId: { type: String, trim: true, unique: true, sparse: true },
  membershipStatus: {
    type: String,
    enum: ["pending", "active", "expired", "suspended", "cancelled"],
    default: "pending"
  },
  phone: { type: String, trim: true, default: "" },
  termsAcceptedAt: { type: Date, required: true }
}, { timestamps: true });

subscriptionSchema.index({ userId: 1, createdAt: -1 });
subscriptionSchema.index({ membershipStatus: 1, expiryDate: 1 });
subscriptionSchema.index({ planType: 1, verificationStatus: 1 });

module.exports = mongoose.model("Subscription", subscriptionSchema);
