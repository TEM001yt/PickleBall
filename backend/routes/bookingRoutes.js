const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const User = require("../models/User");
const Court = require("../models/Court");
const TournamentEvent = require("../models/TournamentEvent");
const protect = require("../middleware/authMiddleware");
const playerOnly = require("../middleware/playerMiddleware");
const { MAX_PLAYERS_PER_SLOT, HOURLY_RATE, getSlotPlayerCounts, canFitPlayers, calculateBookingShares, calculateBookingShare, isValidPaymentAmountPaise } = require("../utils/bookingPricing");
const { ensureCourtDayLock, acquireCourtDayLock } = require("../utils/courtDayLock");
const { eventBlocksBooking } = require("../utils/tournamentDates");
const { validatePhone, validateOptionalPhone } = require("../utils/phoneValidation");
const crypto = require("crypto");
const getRazorpay = require("../utils/razorpayClient");
const { getPaymentMode, assertLiveRazorpayCredentials } = require("../utils/paymentMode");
const { sendBookingSms } = require("../utils/smsProvider");
const { isWeekdayCoachingTime } = require("../utils/timeRanges");
const CoachingSchedule = require("../models/CoachingSchedule");
const Subscription = require("../models/Subscription");

const router = express.Router();

const toMinutes = time => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };
const formatTime = minutes => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const formatTime12h = time => {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
};
const getHourlySlots = (start, end) => {
  const keys = [];
  for (let minute = toMinutes(start); minute < toMinutes(end); minute += 60) keys.push(formatTime(minute));
  return keys;
};

class SlotCapacityError extends Error {}
class CourtUnavailableError extends Error {}
class TournamentConflictError extends Error {}
class CoachingConflictError extends Error {}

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

// Create a Razorpay order for an upcoming booking (player-authenticated).
// The amount is the player's group share in paise.
router.post("/razorpay/order", protect, playerOnly, async (req, res) => {
  try {
    const paymentMode = getPaymentMode();
    const { courtId, bookingDate, startTime, durationHours = 1, playerCount = 1, phone } = req.body;
    const bookWholeCourt = req.body.bookWholeCourt === true;
    if (typeof req.body.bookWholeCourt !== "undefined" && typeof req.body.bookWholeCourt !== "boolean") {
      return res.status(400).json({ success: false, message: "Whole-court selection must be true or false." });
    }

    // Validate required phone number
    let normalizedPhone;
    try {
      normalizedPhone = validatePhone(phone, "Phone number");
    } catch (phoneError) {
      return res.status(400).json({ success: false, message: phoneError.message });
    }

    if (!courtId || !bookingDate || !startTime)
      return res.status(400).json({ success: false, message: "Court, date and start time are required" });
    if (!mongoose.isValidObjectId(courtId))
      return res.status(400).json({ success: false, message: "Invalid court ID" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate))
      return res.status(400).json({ success: false, message: "Date must use YYYY-MM-DD" });
    const dateCheck = new Date(`${bookingDate}T00:00:00.000Z`);
    if (Number.isNaN(dateCheck.getTime()) || dateCheck.toISOString().slice(0, 10) !== bookingDate)
      return res.status(400).json({ success: false, message: "Invalid booking date" });
    const today = new Date().toISOString().slice(0, 10);
    if (bookingDate < today)
      return res.status(400).json({ success: false, message: "Past dates cannot be booked" });
    if (!/^([01]\d|2[0-3]):00$/.test(startTime))
      return res.status(400).json({ success: false, message: "Select a whole-hour start time" });
    const hours = Number(durationHours);
    const players = Number(playerCount);
    if (!Number.isInteger(hours) || hours < 1 || hours > 4 || toMinutes(startTime) + hours * 60 > 1380)
      return res.status(400).json({ success: false, message: "Choose a duration from 1 to 4 hours within opening hours" });
    if (!Number.isInteger(players) || players < 1 || players > 4)
      return res.status(400).json({ success: false, message: "Player count must be between 1 and 4" });
    if (bookWholeCourt && players !== 2)
      return res.status(400).json({ success: false, message: "Whole-court bookings require exactly 2 players." });

    const court = await Court.findOne({ _id: courtId, isActive: true });
    if (!court)
      return res.status(404).json({ success: false, message: "Court not found or inactive" });

    const endTime = formatTime(toMinutes(startTime) + hours * 60);
    const slotKeys = getHourlySlots(startTime, endTime);

    if (/^court\s*1$/i.test(court.name.trim()) && isWeekdayCoachingTime(bookingDate, startTime, endTime, court.name)) {
      return res.status(409).json({
        success: false,
        message: "Coaching is scheduled from 5:00 PM to 6:00 PM every day. Please choose another time."
      });
    }

    await ensureCourtDayLock(court._id, bookingDate);

    const events = await TournamentEvent.find(eventDateQuery(bookingDate))
      .select("title startDate endDate eventDate startTime endTime");
    const matchingAdminBlock = (court.blockedSlots || []).find(block =>
      block.date === bookingDate &&
      toMinutes(block.startTime) < toMinutes(endTime) &&
      toMinutes(block.endTime) > toMinutes(startTime)
    );
    if (matchingAdminBlock) {
      return res.status(409).json({
        success: false,
        message: `${matchingAdminBlock.reason || "Unavailable"} (${formatTime12h(matchingAdminBlock.startTime)}-${formatTime12h(matchingAdminBlock.endTime)})`
      });
    }
    if (events.some(event => eventBlocksBooking(event, bookingDate, startTime, endTime))) {
      return res.status(409).json({
        success: false,
        message: "A tournament is scheduled during this time. Please choose another court or time."
      });
    }

    const existingBookings = await Booking.find({
      court: court._id,
      bookingDate,
      status: { $in: ["Confirmed", "Pending"] },
      $or: [
        { status: "Confirmed" },
        { status: "Pending", reservationExpiresAt: { $gt: new Date() } }
      ]
    });
    if (!canFitPlayers(existingBookings, slotKeys, players, bookWholeCourt))
      return res.status(409).json({
        success: false,
        message: "This time slot is full or does not have enough spaces left. Please choose another slot or reduce the number of players.",
      });

    // Group share of the court's hourly rate for this slot, in rupees.
    const rate = Number(court.hourlyRate || HOURLY_RATE);
    const totalAmount = calculateBookingShare(existingBookings, slotKeys, players, rate, bookWholeCourt);
    const amountInPaise = Math.round(totalAmount * 100);
    if (!isValidPaymentAmountPaise(amountInPaise)) {
      return res.status(400).json({ success: false, message: "The booking amount must be at least ₹0.50." });
    }

    const idempotencyKey = String(req.headers["idempotency-key"] || "").trim();
    if (paymentMode === "mock") {
      if (idempotencyKey) {
        const existing = await Booking.findOne({ idempotencyKey, user: req.user._id, status: "Pending" });
        if (existing?.mockPaymentId && existing.reservationExpiresAt > new Date()) {
          return res.json({
            success: true,
            paymentMode,
            bookingId: existing._id,
            orderId: existing.mockPaymentId,
            amount: amountInPaise,
            currency: "INR",
            keyId: ""
          });
        }
      }

      const mockPaymentId = `mock_${crypto.randomBytes(16).toString("hex")}`;
      const pendingBooking = await Booking.create({
        user: req.user._id,
        court: court._id,
        bookingDate,
        startTime,
        endTime,
        slotKeys,
        durationHours: hours,
        playerCount: players,
        bookWholeCourt,
        totalAmount: amountInPaise / 100,
        amountPerPlayer: amountInPaise / 100 / players,
        status: "Pending",
        paymentStatus: "PENDING",
        paymentMethod: "Mock",
        mockPaymentId,
        phone: normalizedPhone,
        reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        idempotencyKey: idempotencyKey || undefined
      });

      return res.json({
        success: true,
        paymentMode,
        bookingId: pendingBooking._id,
        orderId: mockPaymentId,
        amount: amountInPaise,
        currency: "INR",
        keyId: ""
      });
    }

    assertLiveRazorpayCredentials();
    if (idempotencyKey) {
      const existing = await Booking.findOne({ idempotencyKey, user: req.user._id, status: "Pending" });
      if (existing?.razorpayOrderId && existing.reservationExpiresAt > new Date()) {
        return res.json({
          success: true,
          paymentMode,
          bookingId: existing._id,
          orderId: existing.razorpayOrderId,
          amount: Math.round(existing.totalAmount * 100),
          currency: "INR",
          keyId: process.env.RAZORPAY_KEY_ID
        });
      }
    }

    const session = await mongoose.startSession();
    let pendingBooking;
    let order;
    try {
      await session.withTransaction(async () => {
        await acquireCourtDayLock(court._id, bookingDate, session);
        const activeBookings = await Booking.find({
          court: court._id,
          bookingDate,
          $or: [
            { status: "Confirmed" },
            { status: "Pending", reservationExpiresAt: { $gt: new Date() } }
          ]
        }).session(session);
        if (!canFitPlayers(activeBookings, slotKeys, players, bookWholeCourt)) {
          throw new SlotCapacityError();
        }

        pendingBooking = new Booking({
          user: req.user._id,
          court: court._id,
          bookingDate,
          startTime,
          endTime,
          slotKeys,
          durationHours: hours,
          playerCount: players,
          bookWholeCourt,
          totalAmount: amountInPaise / 100,
          amountPerPlayer: amountInPaise / 100 / players,
          status: "Pending",
          paymentStatus: "PENDING",
          paymentMethod: "Razorpay",
          phone: normalizedPhone,
          reservationExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
          idempotencyKey: idempotencyKey || undefined
        });
        await pendingBooking.save({ session });

        order = await getRazorpay().orders.create({
          amount: amountInPaise,
          currency: "INR",
          receipt: `rcpt_${pendingBooking._id}`,
          notes: {
            bookingId: String(pendingBooking._id),
            courtId: String(courtId),
            userId: String(req.user._id)
          }
        });
        pendingBooking.razorpayOrderId = order.id;
        await pendingBooking.save({ session });
      });
    } finally {
      await session.endSession();
    }

    res.json({
      success: true,
      paymentMode,
      bookingId: pendingBooking._id,
      orderId: order.id,
      amount: amountInPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (err) {
    if (err instanceof SlotCapacityError) {
      return res.status(409).json({ success: false, message: "This time slot is full or does not have enough spaces left." });
    }
    console.error("Razorpay order error:", {
      message: err.message,
      statusCode: err.statusCode,
      error: err.error,
      stack: err.stack
    });
    res.status(err.statusCode || 500).json({ success: false, message: err.message || "Unable to create payment order." });
  }
});

// Availability grid for active courts, one-hour booking blocks, 05:00-23:00.
router.get("/availability", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    const { bookingDate } = req.query;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate || "")) return res.status(400).json({ success: false, message: "Provide bookingDate as YYYY-MM-DD" });
    const courts = await Court.find({ isActive: true }).sort({ name: 1 });
    const bookings = await Booking.find({
      bookingDate,
      $or: [
        { status: "Confirmed" },
        { status: "Pending", reservationExpiresAt: { $gt: new Date() } }
      ]
    }).select("court slotKeys startTime endTime playerCount bookWholeCourt");
    const events = await TournamentEvent.find(eventDateQuery(bookingDate))
      .select("title startDate endDate eventDate startTime endTime");
    const slots = [];
    for (let hour = 5; hour < 23; hour++) slots.push(`${String(hour).padStart(2, "0")}:00`);
    // Get coaching schedule and exceptions once per request
    let scheduleDoc;
    try {
      scheduleDoc = await CoachingSchedule.findOne({ key: "default" });
    } catch (e) {
      scheduleDoc = null;
    }
    const allCoachingExceptions = scheduleDoc ? scheduleDoc.exceptions || [] : [];
    const result = courts.map(court => {
      const courtBookings = bookings.filter(b => b.court.toString() === court._id.toString());
      const playerCounts = getSlotPlayerCounts(courtBookings);
      const blocked = (court.blockedSlots || []).filter(b => b.date === bookingDate);
      const availability = slots.map(startTime => {
        const endTime = formatTime(toMinutes(startTime) + 60);
        const playersBooked = playerCounts.get(startTime) || 0;
        const remainingCapacity = Math.max(0, MAX_PLAYERS_PER_SLOT - playersBooked);
        const matchingEvents = events.filter(item => eventBlocksBooking(item, bookingDate, startTime, endTime));
        const matchingBlocks = blocked.filter(b => toMinutes(b.startTime) < toMinutes(endTime) && toMinutes(b.endTime) > toMinutes(startTime));
        const isAdminBlocked = matchingBlocks.length > 0;
        // Check coaching exceptions per slot
        const coachingExceptions = allCoachingExceptions.filter(e => e.date === bookingDate);
        const coachingMatchingExceptions = coachingExceptions.filter(e =>
          e.type === "cancel"
            ? true // a cancel exception means coaching is not running, so courts are available
            : toMinutes(e.startTime) < toMinutes(endTime) && toMinutes(e.endTime) > toMinutes(startTime)
        );
        const hasCancelException = coachingMatchingExceptions.some(e => e.type === "cancel");
        const hasChangeException = coachingMatchingExceptions.some(e => e.type === "change");
        const isCoachingBlocked =
          /^court\s*1$/i.test(court.name.trim()) &&
          isWeekdayCoachingTime(bookingDate, startTime, endTime, court.name) &&
          !(hasCancelException || hasChangeException);
        const status = matchingEvents.length > 0 || isAdminBlocked || isCoachingBlocked ? "blocked" : remainingCapacity === 0 ? "full" : "available";
        const reasons = [];
        for (const block of matchingBlocks) {
          reasons.push(`${block.reason || "Unavailable"} (${formatTime12h(block.startTime)}-${formatTime12h(block.endTime)})`);
        }
        // Add coaching exception reasons
        for (const exc of coachingMatchingExceptions) {
          if (exc.type === "cancel") {
            reasons.push(`Coaching cancelled for ${exc.date}`);
          } else if (exc.type === "change") {
            reasons.push(`Coaching changed: ${formatTime12h(exc.startTime)}-${formatTime12h(exc.endTime)} (${exc.reason || "Coach unavailable"})`);
          }
        }
        for (const tournament of matchingEvents) {
          const tournamentRange = tournament.startTime && tournament.endTime
            ? ` (${formatTime12h(tournament.startTime)}-${formatTime12h(tournament.endTime)})`
            : "";
          reasons.push(`Tournament: ${tournament.title}${tournamentRange}`);
        }
        if (isCoachingBlocked) {
          reasons.push("Coaching is scheduled from 5:00 PM to 6:00 PM every day.");
        }
        const blockedReason = [...new Set(reasons)].join("\n");
        return { startTime, endTime, status, remainingCapacity, blockedReason };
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
  let verifiedPaymentId;
  try {
    const paymentMode = getPaymentMode();
    if (paymentMode === "mock") {
      const { bookingId } = req.body;
      if (!mongoose.isValidObjectId(bookingId)) {
        return res.status(400).json({ success: false, message: "Valid booking ID is required." });
      }
      const booking = await Booking.findOne({ _id: bookingId, user: req.user._id, status: "Pending" });
      if (!booking) {
        const alreadyConfirmed = await Booking.findOne({ _id: bookingId, user: req.user._id, status: "Confirmed", paymentStatus: "Mock" });
        if (alreadyConfirmed) {
          const confirmed = await Booking.findById(alreadyConfirmed._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
          return res.json({ success: true, message: "Mock booking already confirmed.", booking: confirmed });
        }
        return res.status(404).json({ success: false, message: "Pending mock booking not found." });
      }

      await ensureCourtDayLock(booking.court, booking.bookingDate);
      const session = await mongoose.startSession();
      let confirmed;
      try {
        await session.withTransaction(async () => {
          await acquireCourtDayLock(booking.court, booking.bookingDate, session);
          confirmed = await Booking.findOne({ _id: booking._id, user: req.user._id, status: "Pending" }).session(session);
          if (!confirmed) return;
          const court = await Court.findById(booking.court).session(session);
          if (!court) throw new CourtUnavailableError();
          const events = await TournamentEvent.find(eventDateQuery(booking.bookingDate)).session(session);
          if (events.some(event => eventBlocksBooking(event, booking.bookingDate, booking.startTime, booking.endTime))) {
            throw new TournamentConflictError();
          }
          const existing = await Booking.find({
            court: booking.court,
            bookingDate: booking.bookingDate,
            status: "Confirmed"
          }).session(session);
          if (!canFitPlayers(existing, booking.slotKeys, booking.playerCount, booking.bookWholeCourt)) throw new SlotCapacityError();

          confirmed.status = "Confirmed";
          confirmed.paymentStatus = "Mock";
          confirmed.paymentMethod = "Mock";
          confirmed.paidAmount = confirmed.totalAmount;
          confirmed.paidAt = new Date();
          await confirmed.save({ session });
          await rebalanceBookingShares([...existing, confirmed], session, court.hourlyRate || HOURLY_RATE);
        });
      } finally {
        await session.endSession();
      }

      if (!confirmed?.status || confirmed.status !== "Confirmed") {
        return res.status(409).json({ success: false, message: "The mock booking was already processed or no longer pending." });
      }
      const populated = await Booking.findById(confirmed._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
      return res.status(201).json({ success: true, message: "Mock booking confirmed. No real payment was collected.", booking: populated });
    }

    assertLiveRazorpayCredentials();
    const { bookingId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    if (!mongoose.isValidObjectId(bookingId) || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({ success: false, message: "Booking ID, payment ID, order ID and signature are required." });
    }

    const booking = await Booking.findOne({ _id: bookingId, user: req.user._id });
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found or does not belong to you." });
    if (booking.status === "Confirmed" && booking.razorpayPaymentId === razorpayPaymentId) {
      const confirmed = await Booking.findById(booking._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
      return res.json({ success: true, message: "Payment already verified.", booking: confirmed });
    }
    if (booking.status !== "Pending") return res.status(409).json({ success: false, message: "This booking is no longer pending." });
    if (booking.razorpayOrderId !== razorpayOrderId) return res.status(400).json({ success: false, message: "Payment order does not belong to this booking." });
    if (booking.reservationExpiresAt && booking.reservationExpiresAt < new Date()) {
      booking.status = "Cancelled";
      booking.paymentStatus = "FAILED";
      booking.paymentFailedAt = new Date();
      await booking.save();
      return res.status(410).json({ success: false, message: "The booking reservation expired. Please create a new booking." });
    }

    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
    if (!process.env.RAZORPAY_KEY_SECRET || expected !== razorpaySignature) {
      return res.status(400).json({ success: false, message: "Invalid Razorpay payment signature." });
    }

    const payment = await getRazorpay().payments.fetch(razorpayPaymentId);
    verifiedPaymentId = razorpayPaymentId;
    if (payment.order_id !== razorpayOrderId) return res.status(400).json({ success: false, message: "Payment order verification failed." });
    if (payment.status !== "captured") {
      booking.paymentStatus = payment.status === "authorized" ? "PROCESSING" : "PENDING";
      booking.processingStartedAt = new Date();
      await booking.save();
      return res.status(202).json({ success: false, paymentStatus: "PROCESSING", message: "Payment is still processing." });
    }
    if (Number(payment.amount) !== Math.round(booking.totalAmount * 100)) {
      return res.status(400).json({ success: false, message: "Payment amount does not match the booking amount." });
    }

    await ensureCourtDayLock(booking.court, booking.bookingDate);
    const session = await mongoose.startSession();
    let confirmed;
    try {
      await session.withTransaction(async () => {
        await acquireCourtDayLock(booking.court, booking.bookingDate, session);
        confirmed = await Booking.findOne({ _id: booking._id, user: req.user._id, status: "Pending" }).session(session);
        if (!confirmed) return;
        const court = await Court.findById(booking.court).session(session);
        if (!court) throw new CourtUnavailableError();
        const events = await TournamentEvent.find(eventDateQuery(booking.bookingDate)).session(session);
        if (events.some(event => eventBlocksBooking(event, booking.bookingDate, booking.startTime, booking.endTime))) {
          throw new TournamentConflictError();
        }
        const existing = await Booking.find({
          court: booking.court,
          bookingDate: booking.bookingDate,
          status: "Confirmed"
        }).session(session);
        if (!canFitPlayers(existing, booking.slotKeys, booking.playerCount, booking.bookWholeCourt)) throw new SlotCapacityError();

        confirmed.status = "Confirmed";
        confirmed.paymentStatus = "SUCCESS";
        confirmed.razorpayPaymentId = razorpayPaymentId;
        confirmed.paidAmount = Number(payment.amount) / 100;
        confirmed.paidAt = new Date();
        await confirmed.save({ session });
        await rebalanceBookingShares([...existing, confirmed], session, court.hourlyRate || HOURLY_RATE);
      });
    } finally {
      await session.endSession();
    }

    if (!confirmed?.status || confirmed.status !== "Confirmed") {
      return res.status(409).json({ success: false, message: "The booking was already processed or no longer pending." });
    }
    await User.findByIdAndUpdate(req.user._id, { phone: booking.phone });
    const populated = await Booking.findById(confirmed._id).populate("court", "name hourlyRate courtType").populate("user", "name email phone");
    if (!confirmed.smsNotificationSentAt) {
      try {
        const sms = await sendBookingSms({
          phone: confirmed.phone,
          message: `The Courtyard booking confirmed. Court: ${populated.court?.name || "Pickleball Court"}. Date: ${confirmed.bookingDate}. Time: ${confirmed.startTime}-${confirmed.endTime}. Amount: Rs.${confirmed.paidAmount}. Transaction: ${razorpayPaymentId}.`
        });
        if (sms.sent) {
          confirmed.smsNotificationSentAt = new Date();
          await confirmed.save();
        }
      } catch (smsError) {
        console.error("Booking SMS failed:", smsError);
      }
    }
    res.status(201).json({ success: true, message: "Payment verified and your court is booked!", booking: populated });
  } catch (error) {
    if (error instanceof SlotCapacityError) {
      if (verifiedPaymentId) {
        try {
          await getRazorpay().payments.refund(verifiedPaymentId);
        } catch (refundError) {
          console.error("Slot-conflict refund failed:", refundError);
        }
      }
      return res.status(409).json({ success: false, message: "The court slot filled before payment confirmation. Refund processing was initiated." });
    }
    if (error instanceof TournamentConflictError) {
      if (verifiedPaymentId) {
        try {
          await getRazorpay().payments.refund(verifiedPaymentId);
        } catch (refundError) {
          console.error("Tournament-conflict refund failed:", refundError);
        }
      }
      return res.status(409).json({ success: false, message: "A tournament is scheduled during this time. Refund processing was initiated." });
    }
    console.error("Payment verification error:", error);
    res.status(500).json({ success: false, message: "Could not verify payment." });
  }
});

router.post("/subscription/reserve", protect, playerOnly, async (req, res) => {
  try {
    const { courtId, bookingDate, startTime, phone } = req.body || {};
    if (!mongoose.isValidObjectId(courtId) || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate || "") ||
      !/^([01]\d|2[0-3]):00$/.test(startTime || "")) {
      return res.status(400).json({ success: false, message: "Court, date and a whole-hour start time are required." });
    }
    if (bookingDate < new Date().toISOString().slice(0, 10)) {
      return res.status(400).json({ success: false, message: "Past dates cannot be booked." });
    }

    const subscription = await Subscription.findOne({
      userId: req.user._id,
      membershipStatus: "active",
      paymentStatus: "SUCCESS",
      expiryDate: { $gt: new Date() }
    }).sort({ expiryDate: -1 });
    if (!subscription) return res.status(403).json({ success: false, message: "An active, paid membership is required." });
    if (subscription.planType === "student" && subscription.verificationStatus !== "approved") {
      return res.status(403).json({ success: false, message: "Your student membership is awaiting verification approval." });
    }
    if (subscription.remainingHours < 1) {
      return res.status(409).json({ success: false, message: "You do not have enough membership booking hours." });
    }

    const court = await Court.findOne({ _id: courtId, isActive: true });
    if (!court) return res.status(404).json({ success: false, message: "Court not found or inactive." });
    const endTime = formatTime(toMinutes(startTime) + 60);
    if (toMinutes(endTime) > 1380) return res.status(400).json({ success: false, message: "The selected slot is outside opening hours." });
    // Check coaching schedule exceptions before blocking
    let scheduleDoc;
    try {
      scheduleDoc = await CoachingSchedule.findOne({ key: "default" });
    } catch (e) {
      scheduleDoc = null;
    }
    const coachingExceptions = scheduleDoc ? scheduleDoc.exceptions.filter(e => e.date === bookingDate) : [];
    const coachingMatchingExceptions = coachingExceptions.filter(e =>
      e.type === "cancel"
        ? false // cancelled coaching means courts are available, but we'll still respect the below logic
        : toMinutes(e.startTime) < toMinutes(endTime) && toMinutes(e.endTime) > toMinutes(startTime)
    );
    // Only Court 1 is blocked during 5-6 PM on weekdays unless there's a "change" exception
    const isCourt1 = /^court\s*1$/i.test(court.name.trim());
    const hasChangeException = coachingMatchingExceptions.some(e => e.type === "change");
    if (isCourt1 && isWeekdayCoachingTime(bookingDate, startTime, endTime, court.name) && !hasChangeException) {
      return res.status(409).json({ success: false, message: "Coaching is scheduled from 5:00 PM to 6:00 PM every day." });
    }

    await ensureCourtDayLock(court._id, bookingDate);
    const session = await mongoose.startSession();
    let reservation;
    try {
      await session.withTransaction(async () => {
        await acquireCourtDayLock(court._id, bookingDate, session);
        const lockedSubscription = await Subscription.findOne({
          _id: subscription._id,
          userId: req.user._id,
          membershipStatus: "active",
          paymentStatus: "SUCCESS",
          expiryDate: { $gt: new Date() },
          remainingHours: { $gte: 1 }
        }).session(session);
        if (!lockedSubscription) throw new Error("MEMBERSHIP_UNAVAILABLE");
        if (lockedSubscription.planType === "student" && lockedSubscription.verificationStatus !== "approved") {
          throw new Error("STUDENT_NOT_APPROVED");
        }

        const events = await TournamentEvent.find(eventDateQuery(bookingDate))
          .select("title startDate endDate eventDate startTime endTime")
          .session(session);
        if (events.some(event => eventBlocksBooking(event, bookingDate, startTime, endTime))) {
          throw new TournamentConflictError();
        }

        const matchingAdminBlock = (court.blockedSlots || []).find(block =>
          block.date === bookingDate &&
          toMinutes(block.startTime) < toMinutes(endTime) &&
          toMinutes(block.endTime) > toMinutes(startTime)
        );
        if (matchingAdminBlock) throw new CourtUnavailableError();

        const slotKeys = [startTime];
        const existing = await Booking.find({
          court: court._id,
          bookingDate,
          $or: [
            { status: "Confirmed" },
            { status: "Pending", reservationExpiresAt: { $gt: new Date() } }
          ]
        }).session(session);
        if (!canFitPlayers(existing, slotKeys, 1, false)) throw new SlotCapacityError();

        reservation = await Booking.create([{
          user: req.user._id,
          court: court._id,
          bookingDate,
          startTime,
          endTime,
          slotKeys,
          durationHours: 1,
          playerCount: 1,
          bookWholeCourt: false,
          totalAmount: 0,
          amountPerPlayer: 0,
          status: "Confirmed",
          paymentStatus: "Paid",
          paymentMethod: "Membership",
          subscriptionId: lockedSubscription._id,
          bookingType: "Membership",
          membershipHoursDeducted: 1,
          phone: validateOptionalPhone(phone || req.user.phone || "")
        }], { session }).then(rows => rows[0]);

        lockedSubscription.remainingHours -= 1;
        await lockedSubscription.save({ session });
      });
    } finally {
      await session.endSession();
    }

    if (!reservation) return res.status(409).json({ success: false, message: "The membership reservation could not be confirmed." });
    const populated = await Booking.findById(reservation._id).populate("court", "name hourlyRate courtType");
    res.status(201).json({
      success: true,
      message: "Court reserved using membership.",
      booking: populated,
      remainingHours: subscription.remainingHours - 1
    });
  } catch (error) {
    if (error.message === "MEMBERSHIP_UNAVAILABLE") return res.status(409).json({ success: false, message: "Membership is no longer active or has insufficient hours." });
    if (error.message === "STUDENT_NOT_APPROVED") return res.status(403).json({ success: false, message: "Your student membership is awaiting verification approval." });
    if (error instanceof SlotCapacityError) return res.status(409).json({ success: false, message: "That court slot is no longer available." });
    if (error instanceof CourtUnavailableError) return res.status(409).json({ success: false, message: "That court time is unavailable." });
    if (error instanceof TournamentConflictError) return res.status(409).json({ success: false, message: "A tournament is scheduled during this time." });
    console.error("Membership reservation error:", error);
    res.status(500).json({ success: false, message: "Could not reserve the court using membership." });
  }
});

router.get("/my", protect, playerOnly, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id }).populate("court", "name hourlyRate courtType").sort({ bookingDate: -1, startTime: -1 });
    res.json({ success: true, count: bookings.length, bookings });
  } catch { res.status(500).json({ success: false, message: "Failed to fetch bookings" }); }
});

router.get("/:id/status", protect, async (req, res) => {
  try {
    const filter = { _id: req.params.id };
    if (!req.admin) filter.user = req.user._id;
    const booking = await Booking.findOne(filter).populate("court", "name hourlyRate courtType");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found." });

    if (booking.razorpayPaymentId && booking.status !== "Cancelled") {
      try {
        const payment = await getRazorpay().payments.fetch(booking.razorpayPaymentId);
        if (payment.status === "captured" && booking.paymentStatus !== "SUCCESS") {
          booking.paymentStatus = "SUCCESS";
          booking.paidAmount = Number(payment.amount) / 100;
          booking.paidAt = new Date();
          if (booking.status === "Pending") booking.status = "Confirmed";
          await booking.save();
        } else if (payment.status === "failed") {
          booking.paymentStatus = "FAILED";
          booking.paymentFailedAt = new Date();
          await booking.save();
        }
      } catch (error) {
        console.error("Payment reconciliation failed:", error);
      }
    }

    res.json({
      success: true,
      bookingStatus: booking.status,
      paymentStatus: booking.paymentStatus,
      refundStatus: booking.refundStatus,
      razorpayOrderId: booking.razorpayOrderId,
      razorpayPaymentId: booking.razorpayPaymentId,
      booking
    });
  } catch (error) {
    console.error("Booking status error:", error);
    res.status(500).json({ success: false, message: "Could not retrieve booking status." });
  }
});

router.post("/:id/payment-failed", protect, playerOnly, async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, status: "Pending" });
    if (!booking) return res.status(404).json({ success: false, message: "Pending booking not found." });
    booking.paymentStatus = "FAILED";
    booking.paymentFailedAt = new Date();
    booking.status = "Cancelled";
    await booking.save();
    res.json({ success: true, paymentStatus: "FAILED", bookingStatus: "Cancelled" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Could not record payment failure." });
  }
});

router.patch("/:id/cancel", protect, async (req, res) => {
  let session;
  let refundFailed = false;
  try {
    const filter = { _id: req.params.id, status: { $in: ["Confirmed", "Pending"] } };
    if (!req.admin) filter.user = req.user._id;
    const currentBooking = await Booking.findOne(filter).select("court bookingDate status paymentStatus");
    if (!currentBooking) return res.status(404).json({ success: false, message: "Active booking not found" });

    await ensureCourtDayLock(currentBooking.court, currentBooking.bookingDate);
    session = await mongoose.startSession();
    let cancelledBooking;
    await session.withTransaction(async () => {
      await acquireCourtDayLock(currentBooking.court, currentBooking.bookingDate, session);
      cancelledBooking = await Booking.findOne(filter).session(session);
      if (!cancelledBooking) return;

      const wasConfirmed = cancelledBooking.status === "Confirmed";
      const wasPaid = ["Paid", "SUCCESS"].includes(cancelledBooking.paymentStatus);

      if (wasConfirmed && cancelledBooking.bookingType === "Membership" &&
        cancelledBooking.subscriptionId && !cancelledBooking.membershipHoursRestored) {
        const bookingStart = new Date(`${cancelledBooking.bookingDate}T${cancelledBooking.startTime}:00`);
        const withinCancellationPeriod = bookingStart.getTime() - Date.now() >= 3 * 60 * 60 * 1000;
        if (withinCancellationPeriod) {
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

      // Refund paid bookings immediately through Razorpay.
      if (wasConfirmed && wasPaid) {
        if (cancelledBooking.razorpayPaymentId) {
          if (!["PENDING", "PROCESSED"].includes(cancelledBooking.refundStatus)) {
            try {
              const refund = await getRazorpay().payments.refund(cancelledBooking.razorpayPaymentId, {
                amount: Math.round(Number(cancelledBooking.paidAmount || cancelledBooking.totalAmount) * 100)
              });
              cancelledBooking.razorpayRefundId = refund.id;
              cancelledBooking.refundStatus = refund.status === "processed" ? "PROCESSED" : "PENDING";
              cancelledBooking.refundAmount = Number(refund.amount) / 100;
              if (refund.status === "processed") {
                cancelledBooking.refundedAt = new Date();
                cancelledBooking.paymentStatus = "REFUNDED";
              }
            } catch (refundError) {
              cancelledBooking.refundStatus = "FAILED";
              console.error("Razorpay refund on cancel failed:", refundError);
              refundFailed = true;
            }
          }
        } else {
          console.error("Could not refund cancelled booking: Razorpay payment ID is missing.", cancelledBooking._id);
          refundFailed = true;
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
      await rebalanceBookingShares(remainingBookings, session, lockedCourt?.hourlyRate || HOURLY_RATE);
    });

    if (!cancelledBooking) return res.status(404).json({ success: false, message: "Active booking not found" });
    const populated = await Booking.findById(cancelledBooking._id).populate("court", "name hourlyRate courtType");
    res.json({
      success: true,
      refundFailed,
      message: refundFailed
        ? "Booking cancelled, but the refund could not be completed automatically. Please contact the venue."
        : "Booking cancelled",
      booking: populated
    });
  } catch (error) {
    console.error("Booking cancellation error:", error);
    res.status(500).json({ success: false, message: "Failed to cancel booking" });
  } finally {
    if (session) await session.endSession();
  }
});

module.exports = router;
