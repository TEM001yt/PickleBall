const test = require("node:test");
const assert = require("node:assert/strict");
const playerOnly = require("../middleware/playerMiddleware");

const runMiddleware = request => {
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

  playerOnly(request, response, () => {
    result.nextCalled = true;
  });
  return result;
};

test("allows player and user customer roles", () => {
  for (const role of ["player", "user"]) {
    assert.equal(runMiddleware({ user: { role } }).nextCalled, true);
  }
});

test("blocks admin and unauthenticated requests", () => {
  for (const request of [{ user: { role: "admin" } }, { admin: { role: "admin" } }, {}]) {
    const result = runMiddleware(request);
    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 403);
  }
});
