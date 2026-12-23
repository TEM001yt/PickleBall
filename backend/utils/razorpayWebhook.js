const crypto = require("crypto");
const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Court = require("../models/Court");
const { ensureCourtDayLock, acquireCourtDayLock } = require("./courtDayLock");
const { canFitPlayers } = require("./bookingPricing");
const { sendBookingSms } = require("./smsProvider");
const getRazorpay = require("./razorpayClient");

const handleRazorpayWebhook = async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ success: false, message: "Webhook secret is not configured." });

  const signature = req.headers["x-razorpay-signature"];
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  if (!signature ||
      Buffer.byteLength(expected) !== Buffer.byteLength(String(signature)) ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(signature)))) {
    return res.status(400).json({ success: false, message: "Invalid webhook signature." });
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).json({ success: false, message: "Invalid webhook JSON." });
  }

  const eventId = event.event || "unknown";
  const entity = event.payload?.payment?.entity;
  if (!entity) return res.json({ success: true });

  const paymentId = entity.id;
  const orderId = entity.order_id;
  if (!paymentId) return res.json({ success: true });

  const booking = await Booking.findOne({
    $or: [{ razorpayPaymentId: paymentId }, { razorpayOrderId: orderId }]
  }).populate("court", "name");
  if (!booking) return res.json({ success: true });
  if (booking.webhookEvents.includes(eventId)) return res.json({ success: true });

  if (eventId === "payment.captured" || entity.status === "captured") {
    const payment = await getRazorpay().payments.fetch(paymentId);
    if (payment.order_id === booking.razorpayOrderId &&
        Number(payment.amount) === Math.round(booking.totalAmount * 100)) {
      await ensureCourtDayLock(booking.court, booking.bookingDate);
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await acquireCourtDayLock(booking.court, booking.bookingDate, session);
          const confirmedBooking = await Booking.findOne({
            _id: booking._id,
            status: { $in: ["Pending", "Confirmed"] }
          }).session(session);
          if (!confirmedBooking) return;
          const existing = await Booking.find({
            court: booking.court,
            bookingDate: booking.bookingDate,
            status: "Confirmed",
            _id: { $ne: booking._id }
          }).session(session);
          if (!canFitPlayers(existing, booking.slotKeys, booking.playerCount, booking.bookWholeCourt)) {
            try {
              await getRazorpay().payments.refund(paymentId, {
                amount: Number(payment.amount)
              });
              confirmedBooking.refundStatus = "PENDING";
            } catch (refundError) {
              confirmedBooking.refundStatus = "FAILED";
              console.error("Webhook slot-conflict refund failed:", refundError);
            }
            confirmedBooking.status = "Cancelled";
            confirmedBooking.paymentStatus = "FAILED";
            await confirmedBooking.save({ session });
            return;
          }
          confirmedBooking.razorpayPaymentId = paymentId;
          confirmedBooking.paidAmount = Number(payment.amount) / 100;
          confirmedBooking.paidAt = new Date();
          confirmedBooking.paymentStatus = "SUCCESS";
          confirmedBooking.status = "Confirmed";
          confirmedBooking.webhookEvents.push(eventId);
          await confirmedBooking.save({ session });
        });
      } finally {
        await session.endSession();
      }
      await booking.constructor.findByIdAndUpdate(booking._id, { $set: { webhookEvents: [...new Set([...(booking.webhookEvents || []), eventId])] } });

      const current = await Booking.findById(booking._id);
      if (current.status === "Confirmed" && !current.smsNotificationSentAt) {
        try {
          const court = booking.court?.name || "Pickleball Court";
          const smsResult = await sendBookingSms({
            phone: current.phone,
            message: `The Courtyard booking confirmed. Court: ${court}. Date: ${current.bookingDate}. Time: ${current.startTime}-${current.endTime}. Amount: Rs.${current.paidAmount}. Transaction: ${paymentId}.`
          });
          if (smsResult.sent) {
            current.smsNotificationSentAt = new Date();
            await current.save();
          }
        } catch (error) {
          console.error("Booking SMS failed:", error);
        }
      }
    }
  }

  if (eventId === "payment.failed") {
    booking.paymentStatus = "FAILED";
    booking.paymentFailedAt = new Date();
    if (booking.status === "Pending") booking.status = "Cancelled";
    booking.webhookEvents.push(eventId);
    await booking.save();
  }

  if (eventId === "refund.processed") {
    const refund = event.payload?.refund?.entity;
    booking.razorpayRefundId = refund?.id || booking.razorpayRefundId;
    booking.refundStatus = "PROCESSED";
    booking.refundAmount = Number(refund?.amount || booking.refundAmount || 0) / 100;
    booking.refundedAt = new Date();
    booking.paymentStatus = "REFUNDED";
    booking.webhookEvents.push(eventId);
    await booking.save();
  }

  res.json({ success: true });
};

module.exports = { handleRazorpayWebhook };
