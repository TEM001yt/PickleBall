const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const User = require("../models/User");
const Court = require("../models/Court");
const TournamentEvent = require("../models/TournamentEvent");
const protect = require("../middleware/authMiddleware");
const playerOnly = require("../middleware/playerMiddleware");
const { MAX_PLAYERS_PER_SLOT, HOURLY_RATE, getSlotPlayerCounts, canFitPlayers, calculateBookingShares } = require("../utils/bookingPricing");
const { ensureCourtDayLock, acquireCourtDayLock } = require("../utils/courtDayLock");
const { eventBlocksBooking } = require("../utils/tournamentDates");
const { validatePhone, validateOptionalPhone } = require("../utils/phoneValidation");
const router = express.Router();

const toMinutes = time => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
const formatTime = minutes => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const getHourlySlots = (start, end) => {
  const keys = [];
  for (let minute = toMinutes(start); minute < toMinutes(end); minute += 60) keys.push(formatTime(minute));
  return keys;
};

class SlotCapacityError extends Error {}
class CourtUnavailableError extends Error {}
class TournamentConflictError extends Error {}

const eventDateQuery = bookingDate => ({
  $or: [
    { startDate: { $lte: bookingDate }, endDate: { $gte: bookingDate } },
    { eventDate: bookingDate }
  ]
});

const rebalanceBookingShares = async (bookings, session, hourlyRate) => {
  const shares = calculateBookingShares(bookings, hourlyRate);
  for (const booking of bookings) {
    const share = shares.get(String(booking._id));
    booking.totalAmount = share.totalAmount;
    booking.amountPerPlayer = share.amountPerPlayer;
    await booking.save({ session });
  }
};

// Availability grid for active courts, one-hour booking blocks, 05:00-23:00.
router.get("/availability", async (req, res) => {
  try {
    const { bookingDate } = req.query;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate || "")) return res.status(400).json({ success: false, message: "Provide bookingDate as YYYY-MM-DD" });
    const courts = await Court.find({ isActive: true }).sort({ name: 1 });
    const bookings = await Booking.find({ bookingDate, status: "Confirmed" }).select("court slotKeys startTime endTime playerCount");
    const events = await TournamentEvent.find(eventDateQuery(bookingDate))
      .select("title startDate endDate eventDate");
    const slots = [];
    for (let hour = 5; hour < 23; hour++) slots.push(`${String(hour).padStart(2, "0")}:00`);
    const result = courts.map(court => {
      const courtBookings = bookings.filter(b => b.court.toString() === court._id.toString());
      const playerCounts = getSlotPlayerCounts(courtBookings);
      const blocked = (court.blockedSlots || []).filter(b => b.date === bookingDate);
      const availability = slots.map(startTime => {
        const endTime = formatTime(toMinutes(startTime) + 60);
        const playersBooked = playerCounts.get(startTime) || 0;
        const remainingCapacity = Math.max(0, MAX_PLAYERS_PER_SLOT - playersBooked);
        const event = events.find(item => eventBlocksBooking(item, bookingDate));
        const isBlocked = blocked.some(b => toMinutes(b.startTime) < toMinutes(endTime) && toMinutes(b.endTime) > toMinutes(startTime));
        const status = event || isBlocked ? "blocked" : remainingCapacity === 0 ? "full" : "available";
        return { startTime, endTime, status, remainingCapacity, blockedReason: event ? event.title : isBlocked ? "Unavailable" : "" };
      });
      return { court: { _id: court._id, name: court.name, hourlyRate: court.hourlyRate || HOURLY_RATE, courtType: court.courtType }, slots: availability };
    });
    res.json({ success: true, bookingDate, hourlyRate: HOURLY_RATE, operatingHours: { open: "05:00", close: "23:00" }, courts: result });
  } catch (error) {
    console.error("Availability error:", error);
    res.status(500).json({ success: false, message: "Could not load court availability" });
  }
});

router.post("/", protect, playerOnly, async (req, res) => {
  try {
    const { courtId, bookingDate, startTime, durationHours = 1, playerCount = 1, paymentMethod, paymentStatus, playerUpiId, upiReference, paidAmount, phone, partnerPhone } = req.body;

    // Validate required phone number
    let normalizedPhone;
    try {
      normalizedPhone = validatePhone(phone, "Phone number");
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }

    // Validate optional partner phone for doubles
    let normalizedPartnerPhone = "";
    if (players > 1) {
      try {
        normalizedPartnerPhone = validateOptionalPhone(partnerPhone, "Partner's phone number");
      } catch (phoneError) {
        return res.status(400).json({ success: false, message: phoneError.message });
      }
    }

    // All bookings now require upfront UPI payment
    if (paymentMethod !== "UPI") {
      return res.status(400).json({ success: false, message: "All bookings require upfront UPI payment." });
    }

    // Validate playerUpiId
    const normalizedPlayerUpiId = String(playerUpiId || "").trim().toLowerCase();
    if (!normalizedPlayerUpiId.includes("@") || !/^[a-z0-9.\-_]{2,64}@[a-z]{2,64}$/.test(normalizedPlayerUpiId)) {
      return res.status(400).json({ success: false, message: "Enter a valid UPI ID (e.g. name@okicici) — we use it for payment verification and refunds." });
    }

    // Validate 12-digit UTR
    const utr = String(upiReference || "").trim();
    if (!/^\d{12}$/.test(utr)) {
      return res.status(400).json({ success: false, message: "Enter the 12-digit UPI Transaction ID / UTR from your payment app (GPay, PhonePe, etc.)." });
    }

    if (!courtId || !bookingDate || !startTime) return res.status(400).json({ success: false, message: "Court, date and start time are required" });
    if (!mongoose.isValidObjectId(courtId)) return res.status(400).json({ success: false, message: "Invalid court ID" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) return res.status(400).json({ success: false, message: "Date must use YYYY-MM-DD" });
    const dateCheck = new Date(`${bookingDate}T00:00:00.000Z`);
    if (Number.isNaN(dateCheck.getTime()) || dateCheck.toISOString().slice(0, 10) !== bookingDate) return res.status(400).json({ success: false, message: "Invalid booking date" });
    const today = new Date().toISOString().slice(0, 10);
    if (bookingDate < today) return res.status(400).json({ success: false, message: "Past dates cannot be booked" });
    if (!/^([01]\d|2[0-3]):00$/.test(startTime)) return res.status(400).json({ success: false, message: "Select a whole-hour start time" });
    const hours = Number(durationHours);
    const players = Number(playerCount);
    if (!Number.isInteger(hours) || hours < 1 || hours > 4 || toMinutes(startTime) + hours * 60 > 1380) return res.status(400).json({ success: false, message: "Choose a duration from 1 to 4 hours within opening hours" });
    if (!Number.isInteger(players) || players < 1 || players > 4) return res.status(400).json({ success: false, message: "Player count must be between 1 and 4" });
    const court = await Court.findOne({ _id: courtId, isActive: true });
    if (!court) return res.status(404).json({ success: false, message: "Court not found or inactive" });
    const endTime = formatTime(toMinutes(startTime) + hours * 60);
    const slotKeys = getHourlySlots(startTime, endTime);
    await ensureCourtDayLock(court._id, bookingDate);
    const session = await mongoose.startSession();
    let booking;
    try {
      await session.withTransaction(async () => {
        await acquireCourtDayLock(court._id, bookingDate, session);

        const currentCourt = await Court.findOne({ _id: court._id, isActive: true }).session(session);
        if (!currentCourt) throw new CourtUnavailableError();
        const blocked = (currentCourt.blockedSlots || []).some(b =>
          b.date === bookingDate &&
          toMinutes(b.startTime) < toMinutes(endTime) &&
          toMinutes(b.endTime) > toMinutes(startTime)
        );
        if (blocked) throw new Error("COURT_TIME_BLOCKED");
        const events = await TournamentEvent.find(eventDateQuery(bookingDate)).session(session);
        if (events.some(event => eventBlocksBooking(event, bookingDate))) {
          throw new TournamentConflictError();
        }

        const existingBookings = await Booking.find({
          court: court._id,
          bookingDate,
          status: "Confirmed"
        }).session(session);
        if (!canFitPlayers(existingBookings, slotKeys, players)) throw new SlotCapacityError();

        booking = new Booking({
          user: req.user._id,
          court: court._id,
          bookingDate,
          startTime,
          endTime,
          slotKeys,
          durationHours: hours,
          playerCount: players,
          totalAmount: 0,
          amountPerPlayer: 0,
          paymentMethod: "UPI",
          paymentStatus: "PendingVerification",
          playerUpiId: normalizedPlayerUpiId,
          upiReference: utr,
          phone: normalizedPhone,
          partnerPhone: normalizedPartnerPhone,
          paidAmount: paidAmount || 0
        });
        await rebalanceBookingShares([...existingBookings, booking], session, currentCourt.hourlyRate || HOURLY_RATE);
      });
    } finally {
      await session.endSession();
    }

    // Remember phone and UPI on the profile so the next checkout auto-fills it.
    await User.findByIdAndUpdate(req.user._id, {
      upiId: normalizedPlayerUpiId,
      phone: normalizedPhone
    });

    const populated = await Booking.findById(booking._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
    res.status(201).json({ success: true, message: "Your pickleball court is booked!", booking: populated });
  } catch (error) {
    if (error instanceof SlotCapacityError) {
      return res.status(409).json({ success: false, message: "This time slot is full or does not have enough spaces left. Please choose another slot or reduce the number of players." });
    }
    if (error instanceof CourtUnavailableError) return res.status(404).json({ success: false, message: "Court not found or inactive" });
    if (error instanceof TournamentConflictError) {
      return res.status(409).json({ success: false, message: "A tournament is scheduled during this time. Please choose another time." });
    }
    if (error.message === "COURT_TIME_BLOCKED") {
      return res.status(409).json({ success: false, message: "This court is unavailable during the selected time. Please choose another court or time." });
    }
    console.error("Booking error:", error);
    res.status(500).json({ success: false, message: "Failed to create booking" });
  }
});

router.post("/:id/submit-upi", protect, playerOnly, async (req, res) => {
  try {
    const { upiReference, playerUpiId, phone, partnerPhone } = req.body || {};

    // Validate required phone number
    let normalizedPhone;
    try {
      normalizedPhone = validatePhone(phone, "Phone number");
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }

    // Validate optional partner phone for doubles
    let normalizedPartnerPhone = "";
    if (booking.playerCount > 1) {
      try {
        normalizedPartnerPhone = validateOptionalPhone(partnerPhone, "Partner's phone number");
      } catch (phoneError) {
        return res.status(400).json({ success: false, message: phoneError.message });
      }
    }

    // The player's own UPI ID is required — it is how a refund is sent back
    // if a paid booking is cancelled, and it is saved to the profile so
    // future checkouts auto-fills it.
    const normalizedPlayerUpiId = String(playerUpiId || "").trim().toLowerCase();
    if (!normalizedPlayerUpiId.includes("@") || !/^[a-z0-9.\-_]{2,64}@[a-z]{2,64}$/.test(normalizedPlayerUpiId)) {
      return res.status(400).json({ success: false, message: "Enter a valid UPI ID (e.g. name@okicici) — we use it for payment verification and refunds." });
    }

    // Require 12-digit UTR
    const utr = String(upiReference || "").trim();
    if (!/^\d{12}$/.test(utr)) {
      return res.status(400).json({ success: false, message: "Enter the 12-digit UPI Transaction ID / UTR from your payment app (GPay, PhonePe, etc.)." });
    }

    const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, status: "Confirmed" });
    if (!booking) return res.status(404).json({ success: false, message: "Confirmed booking not found" });
    if (booking.paymentStatus === "Paid") {
      return res.status(409).json({ success: false, message: "This booking is already marked as paid" });
    }

    booking.paymentStatus = "PendingVerification";
    booking.paymentMethod = "UPI";
    booking.upiReference = utr;
    booking.playerUpiId = normalizedPlayerUpiId;
    booking.phone = normalizedPhone;
    booking.partnerPhone = normalizedPartnerPhone;
    booking.paidAmount = booking.totalAmount;
    await booking.save();

    // Remember phone and UPI on the profile so the next checkout auto-fills it.
    await User.findByIdAndUpdate(req.user._id, {
      upiId: normalizedPlayerUpiId,
      phone: normalizedPhone
    });

    const populated = await Booking.findById(booking._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
    res.json({ success: true, message: "UPI reference submitted. We will verify it shortly.", booking: populated });
  } catch (error) {
    console.error("UPI submission error:", error);
    res.status(500).json({ success: false, message: "Could not submit UPI reference" });
  }
});

router.get("/my", protect, playerOnly, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id }).populate("court", "name hourlyRate courtType").sort({ bookingDate: -1, startTime: -1 });
    res.json({ success: true, count: bookings.length, bookings });
  } catch { res.status(500).json({ success: false, message: "Failed to fetch bookings" }); }
});

router.patch("/:id/cancel", protect, async (req, res) => {
  let session;
  try {
    const filter = { _id: req.params.id, status: "Confirmed" };
    if (!req.admin) filter.user = req.user._id;
    const currentBooking = await Booking.findOne(filter).select("court bookingDate");
    if (!currentBooking) return res.status(404).json({ success: false, message: "Active booking not found" });

    await ensureCourtDayLock(currentBooking.court, currentBooking.bookingDate);
    session = await mongoose.startSession();
    let cancelledBooking;
    await session.withTransaction(async () => {
      await acquireCourtDayLock(currentBooking.court, currentBooking.bookingDate, session);
      cancelledBooking = await Booking.findOne(filter).session(session);
      if (!cancelledBooking) return;

      // If booking was paid, mark as RefundPending so admin knows to refund
      if (cancelledBooking.paymentStatus === "Paid") {
        cancelledBooking.paymentStatus = "RefundPending";
        // Keep paidAmount and upiReference intact for refund tracking
      }

      cancelledBooking.status = "Cancelled";
      await cancelledBooking.save({ session });

      const remainingBookings = await Booking.find({
        court: currentBooking.court,
        bookingDate: currentBooking.bookingDate,
        status: "Confirmed"
      }).session(session);
      const lockedCourt = await Court.findById(currentBooking.court).select("hourlyRate").session(session);
      await rebalanceBookingShares(remainingBookings, session, lockedCourt?.hourlyRate || HOURLY_RATE);
    });

    if (!cancelledBooking) return res.status(404).json({ success: false, message: "Active booking not found" });
    const populated = await Booking.findById(cancelledBooking._id).populate("court", "name hourlyRate courtType");
    res.json({ success: true, message: "Booking cancelled", booking: populated });
  } catch (error) {
    console.error("Booking cancellation error:", error);
    res.status(500).json({ success: false, message: "Failed to cancel booking" });
  } finally {
    if (session) await session.endSession();
  }
});

module.exports = router;
