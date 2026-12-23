const getPaymentMode = () => {
<<<<<<< Updated upstream
  const mode = process.env.PAYMENT_MODE || "razorpay";
  if (mode !== "razorpay") {
    throw new Error("Only Razorpay payments are supported.");
=======
  if (process.env.PAYMENT_MODE === "mock") {
    throw new Error("Mock payments are disabled. Use Razorpay test mode.");
  }
  if (process.env.PAYMENT_MODE && process.env.PAYMENT_MODE !== "razorpay") {
    throw new Error("PAYMENT_MODE must be 'razorpay'.");
>>>>>>> Stashed changes
  }
  return "razorpay";
};

const assertLiveRazorpayCredentials = () => {
  if (!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") || !process.env.RAZORPAY_KEY_SECRET) {
    const error = new Error("Live Razorpay credentials are required before accepting payments.");
    error.statusCode = 503;
    throw error;
  }
};

module.exports = { getPaymentMode, assertLiveRazorpayCredentials };
