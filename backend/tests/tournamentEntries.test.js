const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getEntryDivision,
  groupEntriesByDivision,
  groupEntriesByCategory,
  canGenerateBrackets,
  entryMatchesCategoryFormat
} = require("../utils/tournamentEntries");

test("classifies solo and duo entries from the optional partner name", () => {
  const entries = [
    { playerName: "Solo A", partnerName: "" },
    { playerName: "Duo A", partnerName: "Duo B" },
    { playerName: "Solo B", partnerName: "  " }
  ];
  const groups = groupEntriesByDivision(entries);

  assert.equal(getEntryDivision(entries[0]), "solo");
  assert.equal(getEntryDivision(entries[1]), "duo");
  assert.deepEqual(groups.solo.map(entry => entry.playerName), ["Solo A", "Solo B"]);
  assert.deepEqual(groups.duo.map(entry => entry.playerName), ["Duo A"]);
});

test("requires at least two entries in every populated division", () => {
  assert.equal(canGenerateBrackets([
    { partnerName: "" },
    { partnerName: "Duo partner" },
    { partnerName: "Another duo partner" }
  ]), false);
  assert.equal(canGenerateBrackets([
    { partnerName: "" },
    { partnerName: "" },
    { partnerName: "Duo partner" },
    { partnerName: "Another duo partner" }
  ]), true);
});

test("keeps configured gender and label categories separate regardless of solo or duo format", () => {
  assert.equal(canGenerateBrackets([
    { playerName: "Men A", categoryKey: "mens-solo", partnerName: "" },
    { playerName: "Women A", categoryKey: "womens-solo", partnerName: "" }
  ]), false);

  const entries = [
    { playerName: "Men A", categoryKey: "men-solo", partnerName: "" },
    { playerName: "Men B", categoryKey: "men-solo", partnerName: "" },
    { playerName: "Women A", categoryKey: "women-solo", partnerName: "" },
    { playerName: "Women B", categoryKey: "women-solo", partnerName: "" },
    { playerName: "Mixed A", categoryKey: "mixed-duo", partnerName: "Mixed B" },
    { playerName: "Mixed C", categoryKey: "mixed-duo", partnerName: "Mixed D" }
  ];
  const groups = groupEntriesByCategory(entries);

  assert.deepEqual(Object.keys(groups), ["men-solo", "women-solo", "mixed-duo"]);
  assert.equal(groups["men-solo"].length, 2);
  assert.equal(groups["women-solo"].length, 2);
  assert.equal(groups["mixed-duo"].length, 2);
  assert.equal(canGenerateBrackets(entries), true);
});

test("validates participant partner names against their category format", () => {
  assert.equal(entryMatchesCategoryFormat({ partnerName: "" }, { format: "solo" }), true);
  assert.equal(entryMatchesCategoryFormat({ partnerName: "Partner" }, { format: "duo" }), true);
  assert.equal(entryMatchesCategoryFormat({ partnerName: "Partner" }, { format: "solo" }), false);
  assert.equal(entryMatchesCategoryFormat({ partnerName: "" }, { format: "duo" }), false);
});

test("mixed categories always require a doubles partner", () => {
  const mixedCategory = { genderDivision: "mixed", format: "solo" };

  assert.equal(entryMatchesCategoryFormat({ partnerName: "Partner" }, mixedCategory), true);
  assert.equal(entryMatchesCategoryFormat({ partnerName: "" }, mixedCategory), false);
});
