const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeSponsors } = require("../utils/tournamentSponsors");

test("normalizes optional sponsors and contribution amounts", () => {
  assert.deepEqual(normalizeSponsors(undefined), []);
  assert.deepEqual(normalizeSponsors('[{"name":"  Court Co. ","contributionAmount":"1250.50"}]'), [
    { name: "Court Co.", contributionAmount: 1250.5 }
  ]);
});

test("rejects invalid, negative, and duplicate sponsors", () => {
  assert.equal(normalizeSponsors([{ name: "Sponsor", contributionAmount: -1 }]), null);
  assert.equal(normalizeSponsors([
    { name: "Sponsor", contributionAmount: 1 },
    { name: " sponsor ", contributionAmount: 2 }
  ]), null);
  assert.equal(normalizeSponsors("not-json"), null);
});
