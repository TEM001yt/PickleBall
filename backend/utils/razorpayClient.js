const Razorpay = require("razorpay");

let razorpay;

const getRazorpay = () => {
  if (razorpay) return razorpay;

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.");
  }
  if (process.env.VERCEL_ENV === "production" && keyId.startsWith("rzp_test_")) {
    throw new Error("Production cannot use a Razorpay test key. Configure rzp_live_* credentials.");
  }

  razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  return razorpay;
};

module.exports = getRazorpay;
