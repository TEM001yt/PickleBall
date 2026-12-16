const mongoose = require("mongoose");

const tournamentEntrySchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "TournamentEvent", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  playerName: { type: String, required: true, trim: true },
  partnerName: { type: String, trim: true, default: "" },
  categoryKey: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, default: "" },
  partnerPhone: { type: String, trim: true, default: "" },
  addedByAdmin: { type: Boolean, default: false }
}, { timestamps: true });

tournamentEntrySchema.index(
  { event: 1, user: 1 },
  { unique: true, partialFilterExpression: { user: { $exists: true } } }
);
tournamentEntrySchema.index({ event: 1, createdAt: 1 });

module.exports = mongoose.model("TournamentEntry", tournamentEntrySchema);
