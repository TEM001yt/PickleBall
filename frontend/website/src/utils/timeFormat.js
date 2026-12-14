export const formatTime12h = (time24) => {
  if (!time24) return "";
  const [h, m] = time24.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const hour12 = h % 12 || 12;
  const ampm = h >= 12 ? "PM" : "AM";
  return `${hour12}:${String(m).padStart(2, "0")} ${ampm}`;
};

export const formatTimeRange12h = (start24, end24) => {
  if (!start24 || !end24) return "";
  return `${formatTime12h(start24)} – ${formatTime12h(end24)}`;
};

export const getOperatingHours = () => ({ open: "05:00", close: "23:00" });

export const generateSlotOptions = (startHour = 5, endHour = 23) => {
  const slots = [];
  for (let hour = startHour; hour < endHour; hour++) {
    slots.push(`${String(hour).padStart(2, "0")}:00`);
  }
  return slots;
};