const express = require("express");
const mongoose = require("mongoose");
const Court = require("../models/Court");
const Booking = require("../models/Booking");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const router = express.Router();

// Public: show all active courts.
router.get("/", async (req, res) => {
  try {
    const courts = await Court.find({ isActive: true }).sort({ name: 1 });
    res.json({ success: true, count: courts.length, courts });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch courts" });
  }
});

router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { name, hourlyRate } = req.body || {};

    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Court name is required"
      });
    }

    const rate = hourlyRate === undefined || hourlyRate === null || hourlyRate === "" ? 600 : Number(hourlyRate);
    if (!Number.isFinite(rate) || rate <= 0) {
      return res.status(400).json({
        success: false,
        message: "Hourly rate must be a positive number"
      });
    }

    const court = await Court.create({
      name: name.trim(),
      courtType: "Indoor",
      hourlyRate: rate,
      isActive: true
    });

    res.status(201).json({ success: true, court, message: "Court added" });
  } catch (error) {
    console.error("Add court error:", error);
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "A court with this name already exists" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: "Failed to add court" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const court = await Court.findOne({ _id: req.params.id, isActive: true });
    if (!court) return res.status(404).json({ success: false, message: "Court not found" });
    res.json({ success: true, court });
  } catch {
    res.status(400).json({ success: false, message: "Invalid court ID" });
  }
});

// Admin: edit a court's public details and operating status.
router.patch("/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid court ID" });
    const allowed = ["name", "image", "isActive"];
    const updates = {};
    for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
    updates.courtType = "Indoor";
    if (req.body.hourlyRate !== undefined) {
      const rate = Number(req.body.hourlyRate);
      if (!Number.isFinite(rate) || rate <= 0) {
        return res.status(400).json({ success: false, message: "Hourly rate must be a positive number" });
      }
      updates.hourlyRate = rate;
    }
    const court = await Court.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!court) return res.status(404).json({ success: false, message: "Court not found" });
    res.json({ success: true, court, message: "Court updated" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.post("/:id/blocks", protect, adminOnly, async (req, res) => {
  try {
    const { date, startTime, endTime, reason = "Unavailable" } = req.body;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !/^([01]\d|2[0-3]):00$/.test(startTime || "") || !/^([01]\d|2[0-3]):00$/.test(endTime || "") || endTime <= startTime) {
      return res.status(400).json({ success: false, message: "Choose a valid date and whole-hour time range" });
    }
    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: "Court not found" });
    const bookings = await Booking.find({ court: court._id, bookingDate: date, status: "Confirmed" }).select("startTime endTime");
    const startMinutes = Number(startTime.slice(0, 2)) * 60;
    const endMinutes = Number(endTime.slice(0, 2)) * 60;
    const overlaps = bookings.some(booking => {
      const [sh, sm] = booking.startTime.split(":").map(Number);
      const [eh, em] = booking.endTime.split(":").map(Number);
      return sh * 60 + sm < endMinutes && eh * 60 + em > startMinutes;
    });
    if (overlaps) return res.status(409).json({ success: false, message: "This time already has a confirmed booking" });
    court.blockedSlots.push({ date, startTime, endTime, reason });
    await court.save();
    res.status(201).json({ success: true, court, message: "Court time blocked" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.delete("/:id/blocks/:blockId", protect, adminOnly, async (req, res) => {
  try {
    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: "Court not found" });
    court.blockedSlots = court.blockedSlots.filter(block => block._id.toString() !== req.params.blockId);
    await court.save();
    res.json({ success: true, court, message: "Blocked time removed" });
  } catch (error) { res.status(400).json({ success: false, message: error.message }); }
});

module.exports = router;
