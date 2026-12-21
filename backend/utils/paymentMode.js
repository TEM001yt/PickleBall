const getPaymentMode = () => {
  const mode = process.env.PAYMENT_MODE
    || (process.env.NODE_ENV === "production" ? "razorpay" : "mock");

  if (!["mock", "razorpay"].includes(mode)) {
    throw new Error("PAYMENT_MODE must be 'mock' or 'razorpay'.");
  }
  if (mode === "mock" && process.env.NODE_ENV === "production") {
    throw new Error("Mock payments are disabled in production.");
  }

  return mode;
};

module.exports = getPaymentMode;
