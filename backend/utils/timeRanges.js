const overlapsTimeRange = (firstStart, firstEnd, secondStart, secondEnd) =>
  firstStart < secondEnd && firstEnd > secondStart;

const isWeekdayCoachingTime = (bookingDate, startTime, endTime) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(bookingDate || "")) return false;
  const toMinutes = time => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  return toMinutes(startTime) < 18 * 60 && toMinutes(endTime) > 17 * 60;
};

module.exports = { overlapsTimeRange, isWeekdayCoachingTime };
