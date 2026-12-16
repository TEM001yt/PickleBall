const entryId = entry => entry ? String(entry._id || entry) : null;

/**
 * Fisher-Yates shuffle on a shallow copy of the entries array.
 * Returns a new array; the input is not mutated.
 */
const shuffleEntries = entries => {
  const copy = [...entries];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const reconcileMatch = match => {
  const player1 = entryId(match.player1);
  const player2 = entryId(match.player2);
  let winner = entryId(match.winner);
  if (winner && winner !== player1 && winner !== player2) winner = null;
  if (match.isBye && player1 && !player2) winner = player1;
  else if (match.isBye && !player1 && player2) winner = player2;
  else if (!player1 || !player2) winner = null;
  match.winner = winner;
  match.status = winner ? "completed" : "pending";
  // Clear stale score when match has no winner (unplayed) or players changed
  if (!winner) match.score = "";
};

const buildBracketMatches = (event, entriesByDivision) => {
  const matches = [];
  for (const [division, entries] of Object.entries(entriesByDivision)) {
    if (!entries.length) continue;
    // Randomize the draw: shuffle a shallow copy so matchups don't follow registration order.
    const shuffled = shuffleEntries(entries);
    const roundCount = Math.ceil(Math.log2(entries.length));
    const bracketSize = 2 ** roundCount;
    const matchCountRound1 = bracketSize / 2;
    const byeCount = bracketSize - shuffled.length;

    // Spread first-round byes across separate matches so no match pairs two byes.
    const byeMatchIndices = new Set();
    for (let b = 0; b < byeCount; b += 1) {
      byeMatchIndices.add(Math.floor(b * matchCountRound1 / byeCount));
    }

    // Build Round 1 slots: bracketSize positions paired into matches.
    const slots = new Array(bracketSize).fill(null);
    let entryIndex = 0;
    for (let m = 0; m < matchCountRound1; m += 1) {
      const slot1 = m * 2;
      const slot2 = m * 2 + 1;
      if (byeMatchIndices.has(m)) {
        // one bye in this match: entry in slot1, bye (null) in slot2
        slots[slot1] = shuffled[entryIndex++];
      } else {
        slots[slot1] = shuffled[entryIndex++];
        slots[slot2] = shuffled[entryIndex++];
      }
    }

    for (let roundNumber = 1; roundNumber <= roundCount; roundNumber += 1) {
      const matchCount = bracketSize / (2 ** roundNumber);
      for (let matchNumber = 1; matchNumber <= matchCount; matchNumber += 1) {
        const firstIndex = (matchNumber - 1) * 2;
        let player1 = null;
        let player2 = null;
        if (roundNumber === 1) {
          player1 = slots[firstIndex] ? slots[firstIndex]._id || null : null;
          player2 = slots[firstIndex + 1] ? slots[firstIndex + 1]._id || null : null;
        }
        const winner = Boolean(player1) !== Boolean(player2) ? player1 || player2 : null;
        matches.push({
          event,
          division,
          roundNumber,
          matchNumber,
          player1,
          player2,
          winner,
          isBye: Boolean(player1) !== Boolean(player2),
          status: winner ? "completed" : "pending"
        });
      }
    }
  }
  return matches;
};

const synchronizeBracket = matches => {
  const rounds = new Map();
  for (const match of matches) {
    if (!rounds.has(match.roundNumber)) rounds.set(match.roundNumber, []);
    rounds.get(match.roundNumber).push(match);
  }
  const roundNumbers = [...rounds.keys()].sort((first, second) => first - second);
  if (!roundNumbers.length) return matches;

  const potentialEntries = new Map();
  const firstRound = rounds.get(roundNumbers[0]).sort((first, second) => first.matchNumber - second.matchNumber);
  for (const match of firstRound) {
    match.isBye = Boolean(entryId(match.player1)) !== Boolean(entryId(match.player2));
    potentialEntries.set(match, Boolean(entryId(match.player1) || entryId(match.player2)));
    reconcileMatch(match);
  }

  for (let index = 1; index < roundNumbers.length; index += 1) {
    const previousMatches = new Map(rounds.get(roundNumbers[index - 1]).map(match => [match.matchNumber, match]));
    const currentMatches = rounds.get(roundNumbers[index]).sort((first, second) => first.matchNumber - second.matchNumber);
    for (const match of currentMatches) {
      const previousFirst = previousMatches.get(match.matchNumber * 2 - 1);
      const previousSecond = previousMatches.get(match.matchNumber * 2);
      const firstHasEntries = previousFirst ? potentialEntries.get(previousFirst) : false;
      const secondHasEntries = previousSecond ? potentialEntries.get(previousSecond) : false;
      match.player1 = previousFirst?.winner || null;
      match.player2 = previousSecond?.winner || null;
      const hasOnlyOnePlayer = Boolean(entryId(match.player1)) !== Boolean(entryId(match.player2));
      match.isBye = hasOnlyOnePlayer && (!firstHasEntries || !secondHasEntries);
      potentialEntries.set(match, Boolean(firstHasEntries || secondHasEntries));
      reconcileMatch(match);
    }
  }

  return matches;
};

module.exports = { buildBracketMatches, synchronizeBracket };
