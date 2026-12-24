const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const protect = require("../middleware/authMiddleware");
const playerOnly = require("../middleware/playerMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const Subscription = require("../models/Subscription");
const SubscriptionPlan = require("../models/SubscriptionPlan");
const User = require("../models/User");
const Booking = require("../models/Booking");
const { uploadStudentId, storedStudentIdPath } = require("../middleware/studentIdUpload");
const getRazorpay = require("../utils/razorpayClient");
const { getPaymentMode, assertLiveRazorpayCredentials } = require("../utils/paymentMode");

const router = express.Router();

router.get("/plans", async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find({ isActive: true }).sort({ planType: 1 });
    res.json({ success: true, plans });
  } catch (error) {
    console.error("Subscription plans error:", error);
    res.status(500).json({ success: false, message: "Could not load subscription plans" });
  }
});

router.post("/checkout", protect, playerOnly, uploadStudentId, async (req, res) => {
  try {
    const planType = String(req.body.planType || "").toLowerCase();
    if (!["adult", "student"].includes(planType)) {
      return res.status(400).json({ success: false, message: "Choose a valid membership plan." });
    }
    if (req.body.termsAccepted !== "true" && req.body.termsAccepted !== true) {
      return res.status(400).json({ success: false, message: "Accept the subscription terms to continue." });
    }
    if (planType === "student" && !req.file) {
      return res.status(400).json({ success: false, message: "Student ID document is required." });
    }

    const plan = await SubscriptionPlan.findOne({ planType, isActive: true });
    if (!plan) return res.status(404).json({ success: false, message: "Subscription plan not available." });
    if (!plan.durationDays || !plan.totalHours) {
      return res.status(409).json({ success: false, message: "This plan is not yet configured by the administrator." });
    }

    const phone = String(req.body.phone || req.user.phone || "").replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({ success: false, message: "Enter a valid 10-digit Indian phone number." });
    }

    const existingPending = await Subscription.findOne({
      userId: req.user._id,
      planType,
      paymentStatus: "PENDING",
      membershipStatus: "pending"
    }).sort({ createdAt: -1 });
    if (existingPending?.razorpayOrderId) {
      return res.json({
        success: true,
        paymentMode: getPaymentMode(),
        subscriptionId: existingPending._id,
        orderId: existingPending.razorpayOrderId,
        amount: Math.round(existingPending.amount * 100),
        currency: "INR",
        keyId: process.env.RAZORPAY_KEY_ID || ""
      });
    }

    const subscription = await Subscription.create({
      userId: req.user._id,
      planType,
      amount: plan.price,
      duration: plan.durationDays,
      totalHours: plan.totalHours,
      remainingHours: plan.totalHours,
      studentIdDocument: planType === "student" ? storedStudentIdPath(req.file) : "",
      verificationStatus: planType === "student" ? "pending" : "not_required",
      paymentStatus: "PENDING",
      membershipStatus: "pending",
      phone,
      termsAcceptedAt: new Date()
    });

    const paymentMode = getPaymentMode();
    if (paymentMode === "mock") {
      const mockOrderId = `sub_mock_${crypto.randomBytes(16).toString("hex")}`;
      subscription.razorpayOrderId = mockOrderId;
      await subscription.save();
      return res.json({
        success: true,
        paymentMode,
        subscriptionId: subscription._id,
        orderId: mockOrderId,
        amount: Math.round(subscription.amount * 100),
        currency: "INR",
        keyId: ""
      });
    }

    assertLiveRazorpayCredentials();
    const order = await getRazorpay().orders.create({
      amount: Math.round(plan.price * 100),
      currency: "INR",
      receipt: `sub_${subscription._id}`,
      notes: { subscriptionId: String(subscription._id), planType }
    });
    subscription.razorpayOrderId = order.id;
    await subscription.save();

    res.json({
      success: true,
      paymentMode,
      subscriptionId: subscription._id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error("Subscription checkout error:", error);
    res.status(500).json({ success: false, message: "Could not start subscription checkout." });
  }
});

router.post("/verify-payment", protect, playerOnly, async (req, res) => {
  try {
    const { subscriptionId, razorpayOrderId, razorpayPaymentId, razorpaySignature, mock } = req.body || {};
    if (!mongoose.isValidObjectId(subscriptionId)) {
      return res.status(400).json({ success: false, message: "Invalid subscription ID." });
    }
    const subscription = await Subscription.findOne({ _id: subscriptionId, userId: req.user._id });
    if (!subscription) return res.status(404).json({ success: false, message: "Subscription not found." });
    if (subscription.paymentStatus === "SUCCESS") {
      return res.json({ success: true, message: "Payment already verified.", subscription });
    }

    const paymentMode = getPaymentMode();
    if (paymentMode === "mock") {
      if (!mock || subscription.razorpayOrderId !== razorpayOrderId) {
        return res.status(400).json({ success: false, message: "Invalid mock payment verification." });
      }
      subscription.razorpayPaymentId = razorpayPaymentId || `mock_sub_${subscription._id}`;
      subscription.paymentStatus = "SUCCESS";
      if (subscription.planType === "student") {
        subscription.verificationStatus = "approved";
      }
      subscription.startDate = new Date();
      subscription.expiryDate = new Date(Date.now() + subscription.duration * 24 * 60 * 60 * 1000);
      subscription.membershipStatus = "active";
      await subscription.save();
      return res.json({ success: true, message: "Subscription payment verified.", subscription });
    }

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({ success: false, message: "Payment verification details are required." });
    }
    if (subscription.razorpayOrderId !== razorpayOrderId) {
      return res.status(400).json({ success: false, message: "Payment order does not belong to this subscription." });
    }
    assertLiveRazorpayCredentials();
    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
    if (expected !== razorpaySignature) {
      return res.status(400).json({ success: false, message: "Invalid Razorpay payment signature." });
    }

    const payment = await getRazorpay().payments.fetch(razorpayPaymentId);
    if (payment.order_id !== razorpayOrderId || payment.status !== "captured") {
      return res.status(202).json({ success: false, message: "Payment is still processing." });
    }
    if (Number(payment.amount) !== Math.round(subscription.amount * 100)) {
      return res.status(400).json({ success: false, message: "Payment amount does not match the plan price." });
    }

    subscription.razorpayPaymentId = razorpayPaymentId;
    subscription.paymentStatus = "SUCCESS";
    if (subscription.planType === "adult") {
      subscription.startDate = new Date();
      subscription.expiryDate = new Date(Date.now() + subscription.duration * 24 * 60 * 60 * 1000);
      subscription.membershipStatus = "active";
    }
    await subscription.save();
    await User.findByIdAndUpdate(req.user._id, { phone: subscription.phone });
    res.json({ success: true, message: "Subscription payment verified.", subscription });
  } catch (error) {
    console.error("Subscription payment verification error:", error);
    res.status(500).json({ success: false, message: "Could not verify subscription payment." });
  }
});

router.get("/my-subscription", protect, playerOnly, async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id }).sort({ createdAt: -1 });
  const now = new Date();
  await Subscription.updateMany(
    { userId: req.user._id, membershipStatus: "active", expiryDate: { $lte: now } },
    { $set: { membershipStatus: "expired" } }
  );
  const current = subscriptions.find(item => item.membershipStatus === "active" && item.expiryDate > now)
    || subscriptions.find(item => item.membershipStatus === "pending");
  res.json({ success: true, subscription: current || null, usedHours: current ? current.totalHours - current.remainingHours : 0 });
});

router.get("/my-history", protect, playerOnly, async (req, res) => {
  const subscriptions = await Subscription.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, subscriptions });
});

router.post("/renew", protect, playerOnly, async (req, res) => {
  res.status(400).json({ success: false, message: "Renewal is available through the subscription checkout for the selected plan." });
});

router.post("/payment-failed", protect, playerOnly, async (req, res) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.body.subscriptionId,
      userId: req.user._id,
      paymentStatus: "PENDING"
    });
    if (!subscription) return res.status(404).json({ success: false, message: "Pending subscription not found." });
    subscription.paymentStatus = "FAILED";
    await subscription.save();
    res.json({ success: true, subscription });
  } catch (error) {
    res.status(500).json({ success: false, message: "Could not record subscription payment failure." });
  }
});

router.use(protect, adminOnly);

router.get("/admin/all", async (req, res) => {
  const { planType, status, verificationStatus, page = 1, limit = 20, search = "" } = req.query;
  const filter = {};
  if (["adult", "student"].includes(planType)) filter.planType = planType;
  if (["pending", "active", "expired", "suspended", "cancelled"].includes(status)) filter.membershipStatus = status;
  if (["pending", "approved", "rejected", "not_required"].includes(verificationStatus)) filter.verificationStatus = verificationStatus;
  if (mongoose.isValidObjectId(search)) filter._id = search;
  const pageNumber = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
  const [subscriptions, total, revenue] = await Promise.all([
    Subscription.find(filter).populate("userId", "name email phone").sort({ createdAt: -1 })
      .skip((pageNumber - 1) * pageSize).limit(pageSize),
    Subscription.countDocuments(filter),
    Subscription.aggregate([
      { $match: { paymentStatus: "SUCCESS" } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ])
  ]);
  res.json({
    success: true,
    subscriptions,
    revenue: revenue[0]?.total || 0,
    pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) }
  });
});

router.put("/admin/verify/:id", async (req, res) => {
  const subscription = await Subscription.findById(req.params.id);
  if (!subscription) return res.status(404).json({ success: false, message: "Subscription not found." });
  if (subscription.planType !== "student") return res.status(400).json({ success: false, message: "Adult memberships do not require student verification." });
  const decision = String(req.body.verificationStatus || "").toLowerCase();
  if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ success: false, message: "Choose approved or rejected." });
  subscription.verificationStatus = decision;
  if (decision === "approved" && subscription.paymentStatus === "SUCCESS") {
    subscription.startDate = subscription.startDate || new Date();
    subscription.expiryDate = subscription.expiryDate || new Date(Date.now() + subscription.duration * 24 * 60 * 60 * 1000);
    subscription.membershipStatus = "active";
  }
  await subscription.save();
  res.json({ success: true, subscription });
});

router.put("/admin/status/:id", async (req, res) => {
  const status = String(req.body.membershipStatus || "");
  if (!["pending", "active", "expired", "suspended", "cancelled"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid membership status." });
  }
  if (status === "active") {
    const existing = await Subscription.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: "Subscription not found." });
    if (existing.paymentStatus !== "SUCCESS") {
      return res.status(409).json({ success: false, message: "Membership can only be activated after successful payment." });
    }
    if (existing.planType === "student" && existing.verificationStatus !== "approved") {
      return res.status(409).json({ success: false, message: "Student verification must be approved before activation." });
    }
  }
  const updates = { membershipStatus: status };
  if (status === "active") {
    const activeSubscription = await Subscription.findById(req.params.id);
    if (activeSubscription) {
      if (!activeSubscription.startDate) updates.startDate = new Date();
      if (!activeSubscription.expiryDate) {
        updates.expiryDate = new Date(Date.now() + activeSubscription.duration * 24 * 60 * 60 * 1000);
      }
    }
  }
  if (req.body.expiryDate) {
    const expiryDate = new Date(req.body.expiryDate);
    if (Number.isNaN(expiryDate.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid expiry date." });
    }
    updates.expiryDate = expiryDate;
  }
  const subscription = await Subscription.findByIdAndUpdate(req.params.id, updates, { new: true });
  if (!subscription) return res.status(404).json({ success: false, message: "Subscription not found." });
  res.json({ success: true, subscription });
});

router.put("/admin/update-plan/:id", async (req, res) => {
  const plan = await SubscriptionPlan.findById(req.params.id);
  if (!plan) return res.status(404).json({ success: false, message: "Subscription plan not found." });
  const price = req.body.price === undefined ? plan.price : Number(req.body.price);
  const durationDays = req.body.durationDays === undefined ? plan.durationDays : Number(req.body.durationDays);
  const totalHours = req.body.totalHours === undefined ? plan.totalHours : Number(req.body.totalHours);
  if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(durationDays) || durationDays <= 0 || !Number.isFinite(totalHours) || totalHours <= 0) {
    return res.status(400).json({ success: false, message: "Price must be positive; duration and included hours must be positive numbers." });
  }
  plan.price = price;
  plan.durationDays = durationDays;
  plan.totalHours = totalHours;
  if (Array.isArray(req.body.benefits)) plan.benefits = req.body.benefits.map(String);
  if (typeof req.body.isActive === "boolean") plan.isActive = req.body.isActive;
  await plan.save();
  res.json({ success: true, plan });
});

router.get("/admin/plans", async (req, res) => {
  const plans = await SubscriptionPlan.find().sort({ planType: 1 });
  res.json({ success: true, plans });
});

router.get("/admin/:id/bookings", async (req, res) => {
  const subscription = await Subscription.findById(req.params.id).select("userId");
  if (!subscription) return res.status(404).json({ success: false, message: "Subscription not found." });
  const bookings = await Booking.find({
    user: subscription.userId,
    subscriptionId: subscription._id
  }).populate("court", "name").sort({ bookingDate: -1, startTime: -1 });
  res.json({ success: true, bookings });
});

module.exports = router;
