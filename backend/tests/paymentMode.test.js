const test = require("node:test");
const assert = require("node:assert/strict");
const getPaymentMode = require("../utils/paymentMode");

const withEnv = (values, callback) => {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  try {
    callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test("defaults to mock payments outside production", () => {
  withEnv({ PAYMENT_MODE: undefined, NODE_ENV: "development" }, () => {
    assert.equal(getPaymentMode(), "mock");
  });
});

test("defaults to Razorpay in production and rejects mock mode there", () => {
  withEnv({ PAYMENT_MODE: undefined, NODE_ENV: "production" }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
  withEnv({ PAYMENT_MODE: "mock", NODE_ENV: "production" }, () => {
    assert.throws(getPaymentMode, /disabled in production/);
  });
});

test("supports explicitly selecting Razorpay outside production", () => {
  withEnv({ PAYMENT_MODE: "razorpay", NODE_ENV: "development" }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
});

test("rejects unknown payment modes", () => {
  withEnv({ PAYMENT_MODE: "other", NODE_ENV: "development" }, () => {
    assert.throws(getPaymentMode, /must be 'mock' or 'razorpay'/);
  });
});
