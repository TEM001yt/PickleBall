const mongoose = require("mongoose");

const tournamentCategorySchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  genderDivision: { type: String, enum: ["male", "female", "mixed", "open"], required: true },
  format: { type: String, enum: ["solo", "duo"], required: true }
}, { _id: false });

const tournamentSponsorSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  contributionAmount: { type: Number, required: true, min: 0 }
}, { _id: false });

const tournamentEventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  startDate: { type: String },
  endDate: { type: String },
  eventDate: { type: String },
  startTime: { type: String },
  endTime: { type: String },
  details: { type: String, required: true, trim: true },
  image: { type: String, default: "" },
  sponsors: { type: [tournamentSponsorSchema], default: [] },
  maxEntries: { type: Number, min: 2, max: 128, default: 16 },
  categories: { type: [tournamentCategorySchema], default: [] },
  registrationVersion: { type: Number, default: 0 },
  bracketCreatedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }
}, { timestamps: true });

tournamentEventSchema.index({ eventDate: 1, startTime: 1 });
tournamentEventSchema.index({ startDate: 1, endDate: 1 });

module.exports = mongoose.model("TournamentEvent", tournamentEventSchema);
