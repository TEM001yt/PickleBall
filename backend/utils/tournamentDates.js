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

const eventBlocksBooking = (event, bookingDate) => {
  const range = getEventDateRange(event);
  return Boolean(range.startDate && range.endDate && isDateInRange(bookingDate, range));
};

module.exports = { getEventDateRange, isDateInRange, dateRangesOverlap, getDatesInRange, eventBlocksBooking };
