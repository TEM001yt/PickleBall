const overlapsTimeRange = (firstStart, firstEnd, secondStart, secondEnd) =>
  firstStart < secondEnd && firstEnd > secondStart;

const isWeekdayCoachingTime = (bookingDate, startTime, endTime, courtName) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate || "")) return false;
  const toMinutes = time => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  // Only Court 1 has coaching time blocking; check if court is Court 1
  if (!/^court\s*1$/i.test(courtName || "")) return false;
  return toMinutes(startTime) < 18 * 60 && toMinutes(endTime) > 17 * 60;
};

module.exports = { overlapsTimeRange, isWeekdayCoachingTime };
