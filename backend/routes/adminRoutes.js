const express = require("express");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const Admin = require("../models/Admin");
const Booking = require("../models/Booking");
const Court = require("../models/Court");
const User = require("../models/User");
const TournamentEntry = require("../models/TournamentEntry");
const TournamentEvent = require("../models/TournamentEvent");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const getJwtSecret = require("../utils/jwtSecret");
const { ensureCourtDayLock, acquireCourtDayLock } = require("../utils/courtDayLock");
const { calculateBookingShares } = require("../utils/bookingPricing");
const getRazorpay = require("../utils/razorpayClient");
const Subscription = require("../models/Subscription");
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
    const [courts, bookings, players, revenue, collectedRevenueTotals, monthlyTotals, onlineRegistrations, sponsorEvents] = await Promise.all([
      Court.find().sort({ name: 1 }),
      Booking.find({ status: "Confirmed" }).populate("court", "name").populate("user", "name email phone").sort({ bookingDate: -1, startTime: -1 }).limit(200),
      User.countDocuments({ role: "player" }),
      Booking.aggregate([{ $match: { status: "Confirmed" } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }]),
      Booking.aggregate([{ $match: { status: "Confirmed", paymentStatus: "Paid" } }, { $group: { _id: null, total: { $sum: "$paidAmount" } } }]),
      Booking.aggregate([
        { $match: { status: "Confirmed" } },
        { $group: { _id: { $substrBytes: ["$bookingDate", 0, 7] }, revenue: { $sum: "$totalAmount" } } }
      ]),
      TournamentEntry.find({ addedByAdmin: false })
        .select("playerName partnerName categoryKey user event createdAt phone partnerPhone")
        .populate("user", "name email phone")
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
      collectedRevenue: collectedRevenueTotals[0]?.total || 0,
      totalBookedValue: revenue[0]?.total || 0,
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

/**
 * Rebalance the group shares of remaining confirmed bookings on a court/day
 * after a cancellation, mirroring the logic in bookingRoutes.js.
 */
const rebalanceBookingShares = async (bookings, session, hourlyRate) => {
  const shares = calculateBookingShares(bookings, hourlyRate);
  for (const booking of bookings) {
    const share = shares.get(String(booking._id));
    booking.totalAmount = share.totalAmount;
    booking.amountPerPlayer = share.amountPerPlayer;
    await booking.save({ session });
  }
};

// Admin cancellations immediately refund paid bookings through Razorpay.
router.patch("/bookings/:id/cancel", protect, adminOnly, async (req, res) => {
  let session;
  let refundFailed = false;
  try {
    const currentBooking = await Booking.findOne({ _id: req.params.id, status: "Confirmed" });
    if (!currentBooking) return res.status(404).json({ success: false, message: "Active booking not found" });

    await ensureCourtDayLock(currentBooking.court, currentBooking.bookingDate);
    session = await mongoose.startSession();
    let cancelledBooking;
    await session.withTransaction(async () => {
      await acquireCourtDayLock(currentBooking.court, currentBooking.bookingDate, session);
      cancelledBooking = await Booking.findOne({ _id: req.params.id, status: "Confirmed" }).session(session);
      if (!cancelledBooking) return;

      if (cancelledBooking.paymentStatus === "Paid") {
        if (cancelledBooking.razorpayPaymentId) {
          try {
            await getRazorpay().payments.refund(cancelledBooking.razorpayPaymentId);
            cancelledBooking.paymentStatus = "Refunded";
          } catch (refundError) {
            console.error("Admin Razorpay refund on cancel failed:", refundError);
            refundFailed = true;
          }
        } else {
          console.error("Could not refund cancelled booking: Razorpay payment ID is missing.", cancelledBooking._id);
          refundFailed = true;
        }
      }

      if (cancelledBooking.bookingType === "Membership" && cancelledBooking.subscriptionId &&
        !cancelledBooking.membershipHoursRestored) {
        const bookingStart = new Date(`${cancelledBooking.bookingDate}T${cancelledBooking.startTime}:00`);
        if (bookingStart.getTime() - Date.now() >= 3 * 60 * 60 * 1000) {
          const membership = await Subscription.findById(cancelledBooking.subscriptionId).session(session);
          if (membership) {
            membership.remainingHours = Math.min(
              membership.totalHours,
              membership.remainingHours + (cancelledBooking.membershipHoursDeducted || cancelledBooking.durationHours)
            );
            await membership.save({ session });
            cancelledBooking.membershipHoursRestored = true;
          }
        }
      }

      cancelledBooking.status = "Cancelled";
      await cancelledBooking.save({ session });

      const remainingBookings = await Booking.find({
        court: currentBooking.court,
        bookingDate: currentBooking.bookingDate,
        status: "Confirmed"
      }).session(session);
      const lockedCourt = await Court.findById(currentBooking.court).select("hourlyRate").session(session);
      await rebalanceBookingShares(remainingBookings, session, lockedCourt?.hourlyRate || 600);
    });

    if (!cancelledBooking) return res.status(404).json({ success: false, message: "Active booking not found" });
    const populated = await Booking.findById(cancelledBooking._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
    res.json({
      success: true,
      refundFailed,
      message: refundFailed
        ? "Booking cancelled, but the refund could not be completed automatically. Please contact the venue."
        : "Booking cancelled",
      booking: populated
    });
  } catch (error) {
    console.error("Admin booking cancellation error:", error);
    res.status(500).json({ success: false, message: "Failed to cancel booking" });
  } finally {
    if (session) await session.endSession();
  }
});

module.exports = router;
