const test = require("node:test");
const assert = require("node:assert/strict");
const { buildBracketMatches, synchronizeBracket } = require("../utils/tournamentBracket");
const { groupEntriesByDivision, groupEntriesByCategory } = require("../utils/tournamentEntries");

const match = (roundNumber, matchNumber, player1 = null, player2 = null, winner = null) => ({
  roundNumber,
  matchNumber,
  player1,
  player2,
  winner,
  isBye: false,
  status: "pending"
});

test("does not declare a final winner while another feeder match is unresolved", () => {
  const matches = [
    match(1, 1, "A", "B"),
    match(1, 2, "C"),
    match(2, 1)
  ];

  synchronizeBracket(matches);

  assert.equal(matches[1].winner, "C");
  assert.equal(matches[2].player1, null);
  assert.equal(matches[2].player2, "C");
  assert.equal(matches[2].isBye, false);
  assert.equal(matches[2].winner, null);
});

test("recognizes a bye through an empty feeder without treating a pending subtree as empty", () => {
  const matches = [
    match(1, 1, "A", "B"),
    match(1, 2, "C", "D"),
    match(1, 3, "E"),
    match(1, 4),
    match(2, 1),
    match(2, 2),
    match(3, 1)
  ];

  synchronizeBracket(matches);

  assert.equal(matches[5].player1, "E");
  assert.equal(matches[5].isBye, true);
  assert.equal(matches[5].winner, "E");
  assert.equal(matches[6].player1, null);
  assert.equal(matches[6].player2, "E");
  assert.equal(matches[6].isBye, false);
  assert.equal(matches[6].winner, null);
});

test("reversing a result clears a downstream winner who is no longer in that match", () => {
  const matches = [
    match(1, 1, "A", "B"),
    match(1, 2, "C", "D"),
    match(2, 1)
  ];

  matches[0].winner = "A";
  matches[1].winner = "C";
  synchronizeBracket(matches);
  matches[2].winner = "A";
  synchronizeBracket(matches);
  assert.equal(matches[2].winner, "A");

  matches[0].winner = "B";
  synchronizeBracket(matches);

  assert.equal(matches[2].player1, "B");
  assert.equal(matches[2].player2, "C");
  assert.equal(matches[2].winner, null);
  assert.equal(matches[2].status, "pending");
});

test("builds separate brackets that never pair solo entries with duo entries", () => {
  const entries = [
    { _id: "S1", partnerName: "" },
    { _id: "D1", partnerName: "D1 partner" },
    { _id: "S2", partnerName: "" },
    { _id: "D2", partnerName: "D2 partner" }
  ];
  const matches = buildBracketMatches("event", groupEntriesByDivision(entries));

  assert.equal(matches.length, 2);
  assert.deepEqual(matches.map(item => item.division), ["solo", "duo"]);
  assert.deepEqual(matches.map(item => [item.player1, item.player2]), [
    ["S1", "S2"],
    ["D1", "D2"]
  ]);
});

test("advances and reselects winners independently in the solo and duo brackets", () => {
  const entries = [
    { _id: "S1", partnerName: "" },
    { _id: "S2", partnerName: "" },
    { _id: "S3", partnerName: "" },
    { _id: "S4", partnerName: "" },
    { _id: "D1", partnerName: "D1 partner" },
    { _id: "D2", partnerName: "D2 partner" },
    { _id: "D3", partnerName: "D3 partner" },
    { _id: "D4", partnerName: "D4 partner" }
  ];
  const matches = buildBracketMatches("event", groupEntriesByDivision(entries));

  for (const [division, expectedFinalists] of [
    ["solo", ["S1", "S3"]],
    ["duo", ["D1", "D3"]]
  ]) {
    const divisionMatches = matches.filter(item => item.division === division);
    const firstRound = divisionMatches.filter(item => item.roundNumber === 1);
    firstRound.forEach(item => { item.winner = item.player1; });
    synchronizeBracket(divisionMatches);

    const final = divisionMatches.find(item => item.roundNumber === 2);
    assert.deepEqual([final.player1, final.player2], expectedFinalists);
    final.winner = final.player1;
    synchronizeBracket(divisionMatches);

    firstRound[0].winner = firstRound[0].player2;
    synchronizeBracket(divisionMatches);

    assert.equal(final.player1, firstRound[0].player2);
    assert.equal(final.winner, null);
  }
});

test("builds and advances independent brackets for configured gender categories", () => {
  const entries = [
    { _id: "M1", categoryKey: "mens-solo", partnerName: "" },
    { _id: "M2", categoryKey: "mens-solo", partnerName: "" },
    { _id: "M3", categoryKey: "mens-solo", partnerName: "" },
    { _id: "M4", categoryKey: "mens-solo", partnerName: "" },
    { _id: "W1", categoryKey: "womens-solo", partnerName: "" },
    { _id: "W2", categoryKey: "womens-solo", partnerName: "" },
    { _id: "W3", categoryKey: "womens-solo", partnerName: "" },
    { _id: "W4", categoryKey: "womens-solo", partnerName: "" }
  ];
  const matches = buildBracketMatches("event", groupEntriesByCategory(entries));

  assert.deepEqual([...new Set(matches.map(item => item.division))], ["mens-solo", "womens-solo"]);
  const mensMatches = matches.filter(item => item.division === "mens-solo");
  const womensMatches = matches.filter(item => item.division === "womens-solo");
  mensMatches.filter(item => item.roundNumber === 1).forEach(item => { item.winner = item.player1; });
  womensMatches.filter(item => item.roundNumber === 1).forEach(item => { item.winner = item.player1; });
  synchronizeBracket(mensMatches);
  synchronizeBracket(womensMatches);

  const mensFinal = mensMatches.find(item => item.roundNumber === 2);
  const womensFinal = womensMatches.find(item => item.roundNumber === 2);
  assert.deepEqual([mensFinal.player1, mensFinal.player2], ["M1", "M3"]);
  assert.deepEqual([womensFinal.player1, womensFinal.player2], ["W1", "W3"]);
  mensMatches[0].winner = "M2";
  synchronizeBracket(mensMatches);
  synchronizeBracket(womensMatches);
  assert.deepEqual([mensFinal.player1, mensFinal.player2], ["M2", "M3"]);
  assert.deepEqual([womensFinal.player1, womensFinal.player2], ["W1", "W3"]);
});
