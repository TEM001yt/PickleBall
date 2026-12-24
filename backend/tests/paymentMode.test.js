const test = require("node:test");
const assert = require("node:assert/strict");
const { getPaymentMode, assertLiveRazorpayCredentials } = require("../utils/paymentMode");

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

test("defaults to Razorpay", () => {
  withEnv({ PAYMENT_MODE: undefined }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
});

test("supports mock deployment mode", () => {
  for (const mode of ["mock", "razorpay"]) {
    withEnv({ PAYMENT_MODE: mode }, () => {
      assert.equal(getPaymentMode(), mode);
    });
  }
});
test("rejects unknown payment modes", () => {
  withEnv({ PAYMENT_MODE: "other" }, () => {
    assert.throws(getPaymentMode, /must be 'mock' or 'razorpay'/);
  });
});

test("requires live Razorpay credentials in production", () => {
  withEnv({ NODE_ENV: "production", RAZORPAY_KEY_ID: "rzp_test_example", RAZORPAY_KEY_SECRET: "secret" }, () => {
    assert.throws(assertLiveRazorpayCredentials, error => error.statusCode === 503);
  });
  withEnv({ NODE_ENV: "production", RAZORPAY_KEY_ID: "rzp_live_example", RAZORPAY_KEY_SECRET: undefined }, () => {
    assert.throws(assertLiveRazorpayCredentials, error => error.statusCode === 503);
  });
  withEnv({ NODE_ENV: "production", RAZORPAY_KEY_ID: "rzp_live_example", RAZORPAY_KEY_SECRET: "secret" }, () => {
    assert.doesNotThrow(assertLiveRazorpayCredentials);
  });
  withEnv({ NODE_ENV: "development", RAZORPAY_KEY_ID: "rzp_test_example", RAZORPAY_KEY_SECRET: "secret" }, () => {
    assert.doesNotThrow(assertLiveRazorpayCredentials);
  });
});
