const getPaymentMode = () => {
  const mode = process.env.PAYMENT_MODE || "razorpay";
  if (!["mock", "razorpay"].includes(mode)) {
    throw new Error("PAYMENT_MODE must be 'mock' or 'razorpay'.");
  }
  return mode;
};

const assertLiveRazorpayCredentials = () => {
  if (!process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") || !process.env.RAZORPAY_KEY_SECRET) {
    const error = new Error("Live Razorpay credentials are required before accepting payments.");
    error.statusCode = 503;
    throw error;
  }
};

module.exports = { getPaymentMode, assertLiveRazorpayCredentials };
