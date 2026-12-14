const express = require("express");
const mongoose = require("mongoose");
const Community = require("../models/Community");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const router = express.Router();

const isAllowedLink = (value, hosts) => {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
};

router.get("/", async (req, res) => {
  try {
    const communities = await Community.find().sort({ createdAt: -1 });
    res.json({ success: true, communities });
  } catch (error) {
    console.error("Fetch communities error:", error);
    res.status(500).json({ success: false, message: "Could not load communities" });
  }
});

router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { name, details, whatsappUrl = "", instagramUrl = "" } = req.body || {};
    if (
      typeof name !== "string" || !name.trim() ||
      typeof details !== "string" || !details.trim() ||
      typeof whatsappUrl !== "string" ||
      typeof instagramUrl !== "string" ||
      (!whatsappUrl.trim() && !instagramUrl.trim()) ||
      !isAllowedLink(whatsappUrl.trim(), ["chat.whatsapp.com", "wa.me", "whatsapp.com", "www.whatsapp.com"]) ||
      !isAllowedLink(instagramUrl.trim(), ["instagram.com", "www.instagram.com"])
    ) {
      return res.status(400).json({ success: false, message: "Provide a name, details, and at least one valid HTTPS WhatsApp or Instagram link." });
    }

    const community = await Community.create({
      name: name.trim(),
      details: details.trim(),
      whatsappUrl: whatsappUrl.trim(),
      instagramUrl: instagramUrl.trim(),
      createdBy: req.admin._id
    });
    res.status(201).json({ success: true, message: "Community added", community });
  } catch (error) {
    console.error("Create community error:", error);
    res.status(500).json({ success: false, message: "Could not add community" });
  }
});

router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid community ID" });
    }
    const community = await Community.findByIdAndDelete(req.params.id);
    if (!community) return res.status(404).json({ success: false, message: "Community not found" });
    res.json({ success: true, message: "Community removed" });
  } catch (error) {
    console.error("Delete community error:", error);
    res.status(500).json({ success: false, message: "Could not remove community" });
  }
});

module.exports = router;
