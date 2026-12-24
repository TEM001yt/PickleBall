const mongoose = require("mongoose");

const courtSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    hourlyRate: { type: Number, default: 600, min: 0 },
    image: { type: String, default: "" },
    courtType: { type: String, enum: ["Indoor"], default: "Indoor" },
    isActive: { type: Boolean, default: true },
    blockedSlots: [
      { date: String, startTime: String, endTime: String, reason: String },
    ],
  },
  { timestamps: true },
);

module.exports = mongoose.model("Court", courtSchema);
