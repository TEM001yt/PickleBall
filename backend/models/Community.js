const mongoose = require("mongoose");

const communitySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  details: { type: String, required: true, trim: true },
  whatsappUrl: { type: String, default: "" },
  instagramUrl: { type: String, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true }
}, { timestamps: true });

communitySchema.index({ createdAt: -1 });

module.exports = mongoose.model("Community", communitySchema);
