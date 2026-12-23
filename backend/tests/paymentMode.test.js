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

<<<<<<< Updated upstream
test("defaults to Razorpay payments outside production", () => {
  withEnv({ PAYMENT_MODE: undefined, NODE_ENV: "development" }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
});

test("defaults to Razorpay in production", () => {
  withEnv({ PAYMENT_MODE: undefined, NODE_ENV: "production" }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
});

test("supports explicitly selecting Razorpay outside production", () => {
  withEnv({ PAYMENT_MODE: "razorpay", NODE_ENV: "development" }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
});

test("rejects payment modes that do not use Razorpay", () => {
  for (const mode of ["mock", "other"]) {
    withEnv({ PAYMENT_MODE: mode, NODE_ENV: "development" }, () => {
      assert.throws(getPaymentMode, /Only Razorpay payments are supported/);
    });
  }
});

test("rejects unsupported modes in production too", () => {
  withEnv({ PAYMENT_MODE: "mock", NODE_ENV: "production" }, () => {
    assert.throws(getPaymentMode, /Only Razorpay payments are supported/);
  });
});

test("requires live Razorpay credentials before accepting payments", () => {
  withEnv({ RAZORPAY_KEY_ID: "rzp_test_example", RAZORPAY_KEY_SECRET: "secret" }, () => {
    assert.throws(assertLiveRazorpayCredentials, error => error.statusCode === 503);
  });
  withEnv({ RAZORPAY_KEY_ID: "rzp_live_example", RAZORPAY_KEY_SECRET: undefined }, () => {
    assert.throws(assertLiveRazorpayCredentials, error => error.statusCode === 503);
  });
  withEnv({ RAZORPAY_KEY_ID: "rzp_live_example", RAZORPAY_KEY_SECRET: "secret" }, () => {
    assert.doesNotThrow(assertLiveRazorpayCredentials);
=======
test("always uses Razorpay and rejects mock mode", () => {
  withEnv({ PAYMENT_MODE: undefined }, () => {
    assert.equal(getPaymentMode(), "razorpay");
  });
  withEnv({ PAYMENT_MODE: "mock" }, () => {
    assert.throws(getPaymentMode, /Mock payments are disabled/);
  });
});

test("rejects unknown payment modes", () => {
  withEnv({ PAYMENT_MODE: "other" }, () => {
    assert.throws(getPaymentMode, /must be 'razorpay'/);
>>>>>>> Stashed changes
  });
});
