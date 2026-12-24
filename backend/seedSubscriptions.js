require("dotenv").config();
const mongoose = require("mongoose");
const SubscriptionPlan = require("./models/SubscriptionPlan");

const plans = [
  {
    planType: "student",
    name: "Student Membership",
    price: 2000,
    durationDays: 30,
    totalHours: 10,
    benefits: [
      "Student ID verification required",
      "Membership booking access",
      "Booking history",
      "Membership validity tracking",
      "Student-exclusive benefits"
    ],
    isActive: true
  },
  {
    planType: "adult",
    name: "Adult Membership",
    price: 8000,
    durationDays: 30,
    totalHours: 10,
    benefits: [
      "Priority booking",
      "Membership booking access",
      "Booking history",
      "Membership validity tracking",
      "Exclusive member benefits"
    ],
    isActive: true
  }
];

(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    for (const plan of plans) {
      await SubscriptionPlan.updateOne(
        { planType: plan.planType },
        { $set: plan },
        { upsert: true }
      );
    }
    console.log("Subscription plans configured: 30 days, 10 included hours.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
