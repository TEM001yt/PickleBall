const getPaymentMode = () => {
  const mode = process.env.PAYMENT_MODE || "razorpay";
  if (!["mock", "razorpay"].includes(mode)) {
    throw new Error("PAYMENT_MODE must be 'mock' or 'razorpay'.");
  }
  return mode;
};

const assertLiveRazorpayCredentials = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    const error = new Error(
      "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
    );
    error.statusCode = 503;
    throw error;
  }
  if (
    (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") &&
    !process.env.RAZORPAY_KEY_ID.startsWith("rzp_live_")
  ) {
    const error = new Error(
      "Production cannot use a Razorpay test key. Configure rzp_live_* credentials.",
    );
    error.statusCode = 503;
    throw error;
  }
};

module.exports = { getPaymentMode, assertLiveRazorpayCredentials };
