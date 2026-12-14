const express = require("express");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Booking = require("../models/Booking");
const Court = require("../models/Court");
const User = require("../models/User");
const TournamentEntry = require("../models/TournamentEntry");
const TournamentEvent = require("../models/TournamentEvent");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const getJwtSecret = require("../utils/jwtSecret");
const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, inviteCode } = req.body || {};

    // Require admin invite code
    const requiredInviteCode = process.env.ADMIN_INVITE_CODE;
    if (!requiredInviteCode) {
      return res.status(503).json({
        success: false,
        message: "Admin registration is not configured. Contact system administrator."
      });
    }
    if (!inviteCode || inviteCode !== requiredInviteCode) {
      return res.status(403).json({
        success: false,
        message: "Invalid or missing admin invite code"
      });
    }

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide a name, valid email, and password with at least 6 characters"
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const [existingAdmin, existingPlayer] = await Promise.all([
      Admin.exists({ email: normalizedEmail }),
      User.exists({ email: normalizedEmail, role: "player" })
    ]);
    if (existingAdmin || existingPlayer) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }

    const jwtSecret = getJwtSecret();
    const admin = await Admin.create({ name: name.trim(), email: normalizedEmail, password });
    const token = jwt.sign(
      { id: admin._id, accountType: "admin" },
      jwtSecret,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      success: true,
      message: "Admin account created",
      token,
      user: { id: admin._id, name: admin.name, email: admin.email, role: "admin" }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }
    console.error("Admin registration error:", error);
    res.status(500).json({ success: false, message: "Admin registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const admin = await Admin.findOne({ email: email.toLowerCase().trim() }).select("+password");
    if (!admin || !(await admin.comparePassword(password))) {
      return res.status(401).json({ success: false, message: "Invalid admin email or password" });
    }

    res.json({
      success: true,
      message: "Admin login successful",
      token: jwt.sign(
        { id: admin._id, accountType: "admin" },
        getJwtSecret(),
        { expiresIn: "7d" }
      ),
      user: { id: admin._id, name: admin.name, email: admin.email, role: "admin" }
    });
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({ success: false, message: "Admin login failed" });
  }
});

router.use(protect, adminOnly);

router.get("/dashboard", async (req, res) => {
  try {
    const [courts, bookings, players, revenue, monthlyTotals, onlineRegistrations, sponsorEvents] = await Promise.all([
      Court.find().sort({ name: 1 }),
      Booking.find({ status: "Confirmed" }).populate("court", "name").populate("user", "name email").sort({ bookingDate: -1, startTime: -1 }).limit(200),
      User.countDocuments({ role: "player" }),
      Booking.aggregate([{ $match: { status: "Confirmed" } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }]),
      Booking.aggregate([
        { $match: { status: "Confirmed" } },
        { $group: { _id: { $substrBytes: ["$bookingDate", 0, 7] }, revenue: { $sum: "$totalAmount" } } }
      ]),
      TournamentEntry.find({ addedByAdmin: false })
        .select("playerName partnerName categoryKey user event createdAt")
        .populate("user", "name email")
        .populate("event", "title startDate endDate categories")
        .sort({ createdAt: -1 })
        .limit(300),
      TournamentEvent.find({ "sponsors.0": { $exists: true } })
        .select("title startDate endDate sponsors")
        .sort({ startDate: -1, title: 1 })
    ]);
    const totalsByMonth = new Map(monthlyTotals.map(item => [item._id, item.revenue]));
    const now = new Date();
    const monthlyRevenue = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
      const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
      return { month, revenue: totalsByMonth.get(month) || 0 };
    });
    const currentMonth = monthlyRevenue[monthlyRevenue.length - 1];
    res.json({
      success: true,
      courts,
      bookings,
      playerCount: players,
      onlineRegistrations,
      sponsorEvents,
      revenue: revenue[0]?.total || 0,
      monthlyRevenue,
      currentMonthRevenue: currentMonth.revenue
    });
  } catch (error) {
    console.error("Admin dashboard error:", error);
    res.status(500).json({ success: false, message: "Could not load admin dashboard" });
  }
});

router.get("/players", async (req, res) => {
  const players = await User.find({ role: "player" }).select("name email skillLevel createdAt").sort({ createdAt: -1 });
  res.json({ success: true, players });
});

module.exports = router;
