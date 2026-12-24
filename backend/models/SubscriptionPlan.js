const mongoose = require("mongoose");

const subscriptionPlanSchema = new mongoose.Schema({
  planType: { type: String, enum: ["student", "adult"], required: true, unique: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 1 },
  durationDays: { type: Number, required: true, min: 0 },
  totalHours: { type: Number, required: true, min: 0 },
  benefits: { type: [String], default: [] },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model("SubscriptionPlan", subscriptionPlanSchema);
