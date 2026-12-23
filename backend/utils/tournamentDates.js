const getEventDateRange = event => ({
  startDate: event.startDate || event.eventDate,
  endDate: event.endDate || event.eventDate || event.startDate
});

const isDateInRange = (date, range) => date >= range.startDate && date <= range.endDate;

const dateRangesOverlap = (first, second) =>
  first.startDate <= second.endDate && first.endDate >= second.startDate;

const getDatesInRange = (startDate, endDate) => {
  const dates = [];
  const date = new Date(`${startDate}T00:00:00.000Z`);
  const lastDate = new Date(`${endDate}T00:00:00.000Z`);
  while (date <= lastDate) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return dates;
};

const timeRangesOverlap = (firstStart, firstEnd, secondStart, secondEnd) => {
  const toMinutes = value => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value || "")) return null;
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const firstStartMinutes = toMinutes(firstStart);
  const firstEndMinutes = toMinutes(firstEnd);
  const secondStartMinutes = toMinutes(secondStart);
  const secondEndMinutes = toMinutes(secondEnd);
  if ([firstStartMinutes, firstEndMinutes, secondStartMinutes, secondEndMinutes].some(value => value === null)) return false;
  return firstStartMinutes < secondEndMinutes && secondStartMinutes < firstEndMinutes;
};

const eventBlocksBooking = (event, bookingDate, bookingStartTime, bookingEndTime) => {
  const range = getEventDateRange(event);
  if (!range.startDate || !range.endDate || !isDateInRange(bookingDate, range)) return false;
  if (!event.startTime || !event.endTime) return true;
  if (!bookingStartTime) return true;
  const endTime = bookingEndTime || `${String(Number(bookingStartTime.slice(0, 2)) + 1).padStart(2, "0")}:00`;
  return timeRangesOverlap(event.startTime, event.endTime, bookingStartTime, endTime);
};

module.exports = { getEventDateRange, isDateInRange, dateRangesOverlap, getDatesInRange, timeRangesOverlap, eventBlocksBooking };
