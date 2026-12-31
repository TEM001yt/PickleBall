const mongoose = require("mongoose");

const coachingExceptionSchema = new mongoose.Schema({
  date: { type: String, required: true }, // YYYY-MM-DD
  type: { type: String, enum: ["cancel", "change"], default: "cancel" },
  startTime: { type: String }, // only for "change"
  endTime: { type: String },   // only for "change"
  courts: { type: [mongoose.Schema.Types.ObjectId], ref: "Court", default: [] }, // optional override of reserved courts
  reason: { type: String, default: "Coach unavailable" }
}, { _id: true });

const coachingScheduleSchema = new mongoose.Schema({
  // singleton document
  key: { type: String, default: "default", unique: true },
  courts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Court" }],
  startTime: { type: String, default: "17:00" },
  endTime: { type: String, default: "18:00" },
  exceptions: { type: [coachingExceptionSchema], default: [] },
  kidsPrice: { type: Number, default: 2000 },
  adultPrice: { type: Number, default: 3000 }
}, { timestamps: true });

module.exports = mongoose.model("CoachingSchedule", coachingScheduleSchema);