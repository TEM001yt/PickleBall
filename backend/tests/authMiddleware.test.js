const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const protect = require("../middleware/authMiddleware");

test("authenticates legacy user accountType as a customer", async () => {
  const previousSecret = process.env.JWT_SECRET;
  const originalFindById = User.findById;
  process.env.JWT_SECRET = "test-jwt-secret";
  User.findById = async id => ({ _id: id, role: "user" });

  try {
    const token = jwt.sign(
      { id: "customer-id", accountType: "user" },
      process.env.JWT_SECRET
    );
    const request = { headers: { authorization: `Bearer ${token}` } };
    const result = { nextCalled: false, statusCode: null, body: null };
    const response = {
      status(statusCode) {
        result.statusCode = statusCode;
        return this;
      },
      json(body) {
        result.body = body;
        return this;
      }
    };

    await protect(request, response, () => {
      result.nextCalled = true;
    });

    assert.equal(result.nextCalled, true);
    assert.equal(request.user.role, "user");
    assert.equal(result.statusCode, null);
  } finally {
    User.findById = originalFindById;
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  }
});
