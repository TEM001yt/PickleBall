const mongoose = require("mongoose");

const tournamentMatchSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: "TournamentEvent", required: true },
  division: { type: String, required: true, trim: true },
  roundNumber: { type: Number, required: true, min: 1 },
  matchNumber: { type: Number, required: true, min: 1 },
  player1: { type: mongoose.Schema.Types.ObjectId, ref: "TournamentEntry", default: null },
  player2: { type: mongoose.Schema.Types.ObjectId, ref: "TournamentEntry", default: null },
  winner: { type: mongoose.Schema.Types.ObjectId, ref: "TournamentEntry", default: null },
  score: { type: String, default: "", trim: true, maxlength: 40 },
  isBye: { type: Boolean, default: false },
  status: { type: String, enum: ["pending", "completed"], default: "pending" }
}, { timestamps: true });

tournamentMatchSchema.index({ event: 1, division: 1, roundNumber: 1, matchNumber: 1 }, { unique: true });

module.exports = mongoose.model("TournamentMatch", tournamentMatchSchema);
