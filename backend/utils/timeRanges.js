const overlapsTimeRange = (firstStart, firstEnd, secondStart, secondEnd) =>
  firstStart < secondEnd && firstEnd > secondStart;

module.exports = { overlapsTimeRange };
