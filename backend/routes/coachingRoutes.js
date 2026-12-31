const express = require("express");
const mongoose = require("mongoose");
const Court = require("../models/Court");
const User = require("../models/User");
const CoachingSchedule = require("../models/CoachingSchedule");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const router = express.Router();

const toMinutes = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

async function getSchedule() {
  let doc = await CoachingSchedule.findOne({ key: "default" });
  if (!doc) {
    const courts = await Court.find({ isActive: true }).sort({ name: 1 }).limit(2);
    doc = await CoachingSchedule.create({ key: "default", courts: courts.map(c => c._id), startTime: "17:00", endTime: "18:00" });
  }
  return doc;
}

// GET /api/admin/coaching
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const schedule = await getSchedule();
    await schedule.populate("courts", "name");
    const players = await User.find({ role: "player" }).select("name phone email skillLevel createdAt").sort({ createdAt: -1 });
    res.json({
      success: true,
      schedule: {
        courts: schedule.courts,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        kidsPrice: schedule.kidsPrice,
        adultPrice: schedule.adultPrice
      },
      exceptions: schedule.exceptions,
      players
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not load coaching data" });
  }
});

// PUT /api/admin/coaching/schedule
router.put("/schedule", protect, adminOnly, async (req, res) => {
  try {
    const { courtIds, startTime, endTime } = req.body || {};
    if (!Array.isArray(courtIds) || !startTime || !endTime) {
      return res.status(400).json({ success: false, message: "courtIds, startTime, endTime required" });
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) {
      return res.status(400).json({ success: false, message: "Invalid time format" });
    }
    const schedule = await getSchedule();
    schedule.courts = courtIds.map(id => new mongoose.Types.ObjectId(id));
    schedule.startTime = startTime;
    schedule.endTime = endTime;
    await schedule.save();
    await schedule.populate("courts", "name");
    res.json({ success: true, schedule: { courts: schedule.courts, startTime: schedule.startTime, endTime: schedule.endTime } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not save schedule" });
  }
});

// GET /api/coaching/config - public endpoint for pricing
router.get("/config", async (req, res) => {
  try {
    const schedule = await getSchedule();
    res.json({
      success: true,
      kidsPrice: schedule.kidsPrice,
      adultPrice: schedule.adultPrice
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not load pricing config" });
  }
});

// PUT /api/admin/coaching/pricing - admin endpoint to update pricing
router.put("/pricing", protect, adminOnly, async (req, res) => {
  try {
    const { kidsPrice, adultPrice } = req.body || {};
    if (typeof kidsPrice !== "number" || typeof adultPrice !== "number") {
      return res.status(400).json({ success: false, message: "kidsPrice and adultPrice must be numbers" });
    }
    if (kidsPrice < 0 || adultPrice < 0) {
      return res.status(400).json({ success: false, message: "Prices must be non-negative" });
    }
    const schedule = await getSchedule();
    schedule.kidsPrice = kidsPrice;
    schedule.adultPrice = adultPrice;
    await schedule.save();
    res.json({ success: true, kidsPrice: schedule.kidsPrice, adultPrice: schedule.adultPrice });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not save pricing" });
  }
});

// POST /api/admin/coaching/exceptions
router.post("/exceptions", protect, adminOnly, async (req, res) => {
  try {
    const { date, type, startTime, endTime, courts, reason } = req.body || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
      return res.status(400).json({ success: false, message: "Invalid date" });
    }
    if (type === "change") {
      if (!startTime || !endTime) return res.status(400).json({ success: false, message: "startTime and endTime required for change" });
    }
    const schedule = await getSchedule();
    const exc = { date, type: type === "change" ? "change" : "cancel", reason: reason || (type === "change" ? "Timing changed" : "Coach unavailable") };
    if (type === "change") { exc.startTime = startTime; exc.endTime = endTime; }
    if (Array.isArray(courts)) exc.courts = courts.map(id => new mongoose.Types.ObjectId(id));
    schedule.exceptions.push(exc);
    await schedule.save();
    res.json({ success: true, exception: schedule.exceptions[schedule.exceptions.length - 1] });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not create exception" });
  }
});

// DELETE /api/admin/coaching/exceptions/:id
router.delete("/exceptions/:id", protect, adminOnly, async (req, res) => {
  try {
    const schedule = await getSchedule();
    const idx = schedule.exceptions.findIndex(e => String(e._id) === req.params.id);
    if (idx === -1) return res.status(404).json({ success: false, message: "Exception not found" });
    schedule.exceptions.splice(idx, 1);
    await schedule.save();
    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, message: "Could not delete exception" });
  }
});

module.exports = router;