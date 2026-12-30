import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";
import FeedbackMessage from "../components/FeedbackMessage";

const pad = n => String(n).padStart(2, "0");
const toISODate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => toISODate(new Date());

const addDaysISO = (iso, days) => {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + days));
};

// "2026-12-16" -> "Wed, 16 Dec" (parsed in local time to avoid TZ shift)
const prettyDay = iso => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};

// Today only: a slot whose start time has already arrived counts as
// passed, even if the backend still reports it as available.
const isPastSlot = (selectedDate, startTime) => {
  if (selectedDate !== today()) return false;
  const now = new Date();
  const [h, m] = startTime.split(":").map(Number);
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
};

const MAX_SPOTS = 4; // backend MAX_PLAYERS_PER_SLOT

// "Tournament: MPBL (7:00 AM-10:00 PM)" -> "TOURNAMENT: MPBL • 7:00 AM – 10:00 PM"
const tournamentBanner = slots => {
  const line = slots.find(slot => /tournament/i.test(slot.blockedReason || ""))?.blockedReason
    ?.split("\n")
    .find(reason => /tournament/i.test(reason));
  if (!line) return "";
  const match = /Tournament:\s*(.*?)\s*(?:\((.*?)\))?\s*$/i.exec(line);
  const title = match && match[1] ? match[1] : "";
  const range = match && match[2] ? match[2] : "";
  const cleanRange = range ? range.replace(/\s*[-–]\s*/, " – ") : "";
  return `TOURNAMENT: ${title}${cleanRange ? ` • ${cleanRange}` : ""}`;
};

export default function Courts() {
  const [date, setDate] = useState(today());
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const quickDays = useMemo(() => [0, 1, 2, 3, 4, 5].map(n => addDaysISO(today(), n)), []);

  useEffect(() => {
    let alive = true;
    const loadAvailability = (showLoading = false) => {
      if (showLoading) setLoading(true);
      setError("");
      return apiRequest(`/api/bookings/availability?bookingDate=${date}&_=${Date.now()}`)
        .then(data => { if (alive) setCourts(data.courts || []); })
        .catch(err => { if (alive) setError(err.message); })
        .finally(() => { if (alive && showLoading) setLoading(false); });
    };

    loadAvailability(true);
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadAvailability(false);
    }, 10000);
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") loadAvailability(false);
    };
    const refreshOnVisibility = () => {
      if (document.visibilityState === "visible") loadAvailability(false);
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnVisibility);
    const refreshOnAvailabilityUpdate = event => {
      if (event.key === "availabilityUpdated") loadAvailability(false);
    };
    window.addEventListener("storage", refreshOnAvailabilityUpdate);
    return () => {
      alive = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
      window.removeEventListener("storage", refreshOnAvailabilityUpdate);
    };
  }, [date]);

  const handleDateChange = value => {
    if (!value) return; // date cleared in the picker — keep current selection
    setDate(value < today() ? today() : value); // past dates are not bookable
  };

  const slotView = slot => {
    if (isPastSlot(date, slot.startTime)) {
      return { state: "past", bookable: false, title: "This time has already passed" };
    }
    if (slot.status === "available") {
      return {
        state: "available",
        bookable: true,
        title: `Book ${formatTime12h(slot.startTime)} – ${formatTime12h(slot.endTime)}; ${slot.remainingCapacity} of ${MAX_SPOTS} player spots open`,
      };
    }
    if (slot.status === "full") {
      return { state: "full", bookable: false, title: "This court hour is fully booked" };
    }
    return {
      state: "blocked",
      bookable: false,
      title: slot.blockedReason || "Unavailable",
    };
  };

  return (
    <main className="page-container">
      <span className="eyebrow">ONLY PICKLEBALL. ONLY GOOD RALLIES.</span>
      <h1 className="page-title">CHOOSE YOUR COURT</h1>
      <p className="page-description">Compare live availability across all active courts. Every court is ₹600 per hour.</p>
      <div className="availability-toolbar">
        <label htmlFor="booking-date">Select playing date</label>
        <input id="booking-date" type="date" min={today()} value={date} onChange={e => handleDateChange(e.target.value)} />
        <div className="date-pills" role="group" aria-label="Quick date">
          {quickDays.map((day, i) => (
            <button
              type="button"
              key={day}
              className={`date-pill${day === date ? " active" : ""}`}
              aria-pressed={day === date}
              onClick={() => setDate(day)}
            >{i === 0 ? "Today" : i === 1 ? "Tomorrow" : prettyDay(day)}</button>
          ))}
        </div>
      </div>
      <section className="availability-results">
        <div className="availability-legend"><span><i className="dot available-dot" /> Available spots</span><span><i className="dot booked-dot" /> Full</span><span><i className="dot blocked-dot" /> Unavailable / passed</span></div>
        {loading && (
        <section className="availability-card skeleton-card">
          <div className="availability-card-head">
            <div>
              <span className="eyebrow">INDOOR PICKLEBALL</span>
              <h2>Loading courts...</h2>
            </div>
            <div className="availability-card-actions">
              <strong>₹600<span>/hour</span></strong>
            </div>
          </div>
          <div className="slot-grid">
            {Array(6).fill(0).map((_, i) => (
              <div key={i} className="skeleton-row skeleton-row-first" />
            ))}
            <div key={6} className="skeleton-row skeleton-row-mid" />
            <div key={7} className="skeleton-row skeleton-row-last" />
          </div>
        </section>
      )}
        <FeedbackMessage>{error}</FeedbackMessage>
        {!loading && !error && courts.length === 0 && <p>No courts are active. Please contact the administrator.</p>}
        <div className="availability-courts">
          {courts.map(({ court, slots }) => {
            const firstBookable = slots.find(slot => slotView(slot).bookable);
            const tournamentDay = slots.some(slot => /tournament/i.test(slot.blockedReason || ""));
            return (
              <section
                className={`availability-card ${firstBookable ? "has-available-slots" : "no-available-slots"}`}
                key={court._id}
              >
                <div className="availability-card-head">
                  <div><span className="eyebrow">INDOOR PICKLEBALL</span><h2>{court.name}</h2>
                    {tournamentDay && <span className="court-tournament-badge">{tournamentBanner(slots)}</span>}
                  </div>
                  <div className="availability-card-actions">
                    <strong>₹600<span>/hour</span></strong>
                    <button
                      type="button"
                      className="book-court-button"
                      disabled={!firstBookable}
                      title={firstBookable ? `Book ${court.name}` : "No bookable times on this date"}
                      onClick={() => firstBookable && navigate(`/book/${court._id}?date=${date}&start=${firstBookable.startTime}`)}
                    >Book Court</button>
                  </div>
                </div>
                <div className="slot-grid">
                  {slots.map(slot => {
                    const view = slotView(slot);
                    const availableSpots = view.bookable
                      ? Math.floor(Math.max(0, Math.min(MAX_SPOTS, Number(slot.remainingCapacity) || 0)))
                      : 0;
                    return (
                      <button
                        key={slot.startTime}
                        aria-disabled={!view.bookable}
                        className={`slot-choice ${view.state}`}
                        aria-label={`${formatTime12h(slot.startTime)}. ${view.title}`}
                        title={view.title}
                        onClick={() => {
                          if (view.bookable) {
                            navigate(`/book/${court._id}?date=${date}&start=${slot.startTime}`);
                          }
                        }}
                      >
                        {formatTime12h(slot.startTime)}
                        <small className="slot-status" aria-hidden="true">
                          {view.state === "blocked" ? (
                            <span className="slot-short-label">
                              {/tournament/i.test(slot.blockedReason || "")
                                ? "TOURNAMENT"
                                : /coach/i.test(slot.blockedReason || "")
                                ? "COACHING"
                                : "BLOCKED"}
                            </span>
                          ) : view.state === "full" ? (
                            <span className="slot-short-label">FULL</span>
                          ) : (
                            <span className="slot-capacity-dots">
                              {Array.from({ length: MAX_SPOTS }, (_, index) => (
                                <span
                                  key={index}
                                  className={`slot-capacity-dot ${index < availableSpots ? "available" : "unavailable"}`}
                                />
                              ))}
                            </span>
                          )}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
        <p className="availability-footnote">Opening hours: 5:00 AM – 11:00 PM. Bookings are in one-hour blocks. Each court hour fits up to 4 players, and the fee is split across everyone booked. If your preferred time is unavailable, choose another court above.</p>
      </section>
      <p><Link to="/my-bookings" className="text-link">View my bookings →</Link></p>
    </main>
  );
}
