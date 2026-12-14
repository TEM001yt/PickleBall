import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";
import { getStoredAccountType } from "../utils/auth";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
export default function BookCourt() {
  const { courtId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [date, setDate] = useState(params.get("date") || today());
  const [startTime, setStartTime] = useState(params.get("start") || "");
  const [duration, setDuration] = useState(1);
  const [playerCount, setPlayerCount] = useState(1);
  const [court, setCourt] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    apiRequest(`/api/bookings/availability?bookingDate=${date}`)
      .then(data => {
        const selected = (data.courts || []).find(item => item.court._id === courtId);
        setCourt(selected || null);
      }).catch(err => setError(err.message));
  }, [date, courtId]);
  const slots = useMemo(() => {
    if (!court || !startTime) return [];
    const startHour = Number(startTime.slice(0,2));
    return Array.from({ length: Number(duration) }, (_, i) => `${String(startHour+i).padStart(2,"0")}:00`);
  }, [court, startTime, duration]);
  const selectedSlots = slots.map(time => court?.slots.find(slot => slot.startTime === time));
  const isAvailable = slots.length > 0 && selectedSlots.every(slot =>
    slot?.status === "available" && slot.remainingCapacity >= playerCount
  );
  const availablePlayers = selectedSlots.length
    ? Math.min(...selectedSlots.map(slot => slot?.remainingCapacity || 0))
    : 4;
  const total = selectedSlots.reduce((amount, slot) => {
    if (!slot) return amount;
    const alreadyBooked = 4 - slot.remainingCapacity;
    return amount + 600 * playerCount / (alreadyBooked + playerCount);
  }, 0);
  const playerOptions = [1, 2, 3, 4].filter(count => count <= availablePlayers);
  useEffect(() => {
    if (availablePlayers > 0 && playerCount > availablePlayers) setPlayerCount(availablePlayers);
  }, [availablePlayers, playerCount]);
  const handleSubmit = async e => {
    e.preventDefault(); setError("");
    if (!localStorage.getItem("token")) return navigate(`/login?redirect=${encodeURIComponent(`/book/${courtId}?date=${date}&start=${startTime}`)}`);
    if (getStoredAccountType() === "admin") return setError("Admin accounts cannot make player bookings.");
    if (!isAvailable) return setError("That time is no longer available. Please choose another court or time.");
    setSubmitting(true);
    try {
      const data = await apiRequest("/api/bookings", { method: "POST", body: JSON.stringify({ courtId, bookingDate: date, startTime, durationHours: Number(duration), playerCount: Number(playerCount) }) });
      navigate("/my-bookings", { state: { successMessage: data.message } });
    } catch (err) {
      setError(err.message);
      const fresh = await apiRequest(`/api/bookings/availability?bookingDate=${date}`).catch(() => null);
      if (fresh) setCourt((fresh.courts || []).find(item => item.court._id === courtId) || null);
    } finally { setSubmitting(false); }
  };
  if (!court) return <main className="page-container"><h1 className="page-title">BOOK A PICKLEBALL COURT</h1><p>{error || "Loading court availability..."}</p><button className="primary-button" onClick={() => navigate("/courts")}>Back to all courts</button></main>;
  const availableStarts = court.slots.filter(slot => slot.status === "available");
  return <main className="page-container"><span className="eyebrow">YOUR GAME STARTS HERE</span><h1 className="page-title">CONFIRM YOUR BOOKING</h1>
    <form className="booking-layout" onSubmit={handleSubmit}>
      <section className="booking-card"><div className="booking-court-banner">INDOOR PICKLEBALL</div><h2>{court.court.name}</h2><div className="booking-price">₹600 <span>/ court / hour</span></div>
        <label htmlFor="date">Playing date</label><input id="date" className="booking-input" type="date" min={today()} value={date} onChange={e => { setDate(e.target.value); setStartTime(""); }} />
        <label>Choose start time</label><div className="time-grid">{availableStarts.map(slot => <button type="button" key={slot.startTime} className={`time-button ${startTime === slot.startTime ? "selected" : ""}`} onClick={() => setStartTime(slot.startTime)}>{formatTime12h(slot.startTime)} ({slot.remainingCapacity} left)</button>)}</div>
        {availableStarts.length === 0 && <p className="error-message">No available start times for this date.</p>}
        <label htmlFor="duration">Duration</label><select id="duration" className="booking-input" value={duration} onChange={e => setDuration(Number(e.target.value))}>{[1,2,3,4].map(n => <option key={n} value={n}>{n} {n === 1 ? "hour" : "hours"}</option>)}</select>
        <label htmlFor="players">Players in your booking</label><select id="players" className="booking-input" value={playerCount} onChange={e => setPlayerCount(Number(e.target.value))}>{playerOptions.map(n => <option key={n} value={n}>{n} {n === 1 ? "player" : "players"}</option>)}</select>
        {startTime && availablePlayers === 0 && <p className="error-message">There are not enough spaces for this duration. Choose another time or shorten the booking.</p>}
        <p className="booking-note">Up to four players can share each court hour. The fee is split equally across everyone booked for each hour; shares update as players join or cancel. Payment collection is not connected yet.</p>
      </section>
      <aside className="booking-summary"><h2>Booking Summary</h2><p><strong>Court:</strong> {court.court.name}</p><p><strong>Date:</strong> {date}</p><p><strong>Time:</strong> {startTime ? `${formatTime12h(startTime)} – ${formatTime12h(`${String(Number(startTime.slice(0,2))+Number(duration)).padStart(2,"0")}:00`)}` : "Choose a time"}</p><p><strong>Duration:</strong> {duration} hour(s)</p><p><strong>Players:</strong> {playerCount}</p><div className="summary-total"><span>Estimated group share</span><strong>₹{total.toFixed(2)}</strong></div><p><strong>Each player pays: ₹{(total/playerCount).toFixed(2)}</strong></p>{error && <p className="error-message">{error}</p>}<button className="auth-button" disabled={submitting || !isAvailable}>{submitting ? "Confirming..." : "Confirm Booking"}</button><p className="booking-note">Availability is checked again by the server when you confirm.</p></aside>
    </form>
    <p style={{marginTop:20}}><button className="text-link" onClick={() => navigate("/courts")}>← See all courts and availability</button></p>
  </main>;
}
