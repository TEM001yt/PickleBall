const overlapsTimeRange = (firstStart, firstEnd, secondStart, secondEnd) =>
  firstStart < secondEnd && firstEnd > secondStart;

const toMinutes = time => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

// Returns true if the given slot is blocked by coaching for this court.
// Reads the saved schedule and per-date exceptions (cancel / change) so
// coaching blocks are dynamic instead of hardcoded to Court 1 at 17:00-18:00.
// schedule: { courts: [ObjectId], startTime: "HH:MM", endTime: "HH:MM", exceptions: [...] }
// exceptionsForDate: array of { type: "cancel"|"change", courts: [ObjectId|{}], startTime?, endTime?, reason? }
const isCoachingBlocked = (schedule, courtId, bookingDate, startTime, endTime, exceptionsForDate) => {
  if (!schedule) return false;
  if (!schedule.courts || schedule.courts.length === 0 || !courtId) return false;

  // Is this court one of the reserved coaching courts?
  const courtInSchedule = schedule.courts.some(c => String(c._id || c) === String(courtId));
  if (!courtInSchedule) return false;

  // A cancel exception for this court/date means coaching is not running.
  if (
    exceptionsForDate &&
    exceptionsForDate.some(
      e => e.type === "cancel" && (!e.courts || e.courts.length === 0 || e.courts.some(c => String(c._id || c) === String(courtId)))
    )
  ) {
    return false;
  }

  // Base coaching time range for this day; a change exception overrides it for affected courts.
  let coachStart = schedule.startTime || "17:00";
  let coachEnd = schedule.endTime || "18:00";
  if (exceptionsForDate) {
    const changeExc = exceptionsForDate.find(
      e =>
        e.type === "change" &&
        (!e.courts || e.courts.length === 0 || e.courts.some(c => String(c._id || c) === String(courtId))) &&
        e.startTime &&
        e.endTime
    );
    if (changeExc) {
      coachStart = changeExc.startTime;
      coachEnd = changeExc.endTime;
    }
  }

  return toMinutes(startTime) < toMinutes(coachEnd) && toMinutes(endTime) > toMinutes(coachStart);
};

module.exports = { overlapsTimeRange, isCoachingBlocked };
