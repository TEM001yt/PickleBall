import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };

export default function Courts() {
  const [date, setDate] = useState(today());
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    apiRequest(`/api/bookings/availability?bookingDate=${date}`, { headers: {} })
      .then(data => { if (alive) setCourts(data.courts || []); })
      .catch(err => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [date]);

  return (
    <main className="page-container">
      <span className="eyebrow">ONLY PICKLEBALL. ONLY GOOD RALLIES.</span>
      <h1 className="page-title">CHOOSE YOUR COURT</h1>
      <p className="page-description">Compare live availability across all active courts. Every court is ₹600 per hour.</p>
      <div className="availability-toolbar">
        <label htmlFor="booking-date">Select playing date</label>
        <input id="booking-date" type="date" min={today()} value={date} onChange={e => setDate(e.target.value)} />
        <span className="rate-note">₹600 / court / hour</span>
      </div>
      <div className="availability-legend"><span><i className="dot available-dot"/> Spaces available</span><span><i className="dot booked-dot"/> Full</span><span><i className="dot blocked-dot"/> Unavailable</span></div>
      {loading && <p>Checking court availability...</p>}
      {error && <p className="error-message">{error}</p>}
      {!loading && !error && courts.length === 0 && <p>No courts are active. Please contact the administrator.</p>}
      <div className="availability-courts">
        {courts.map(({ court, slots }) => (
          <section className="availability-card" key={court._id}>
            <div className="availability-card-head"><div><span className="eyebrow">INDOOR PICKLEBALL</span><h2>{court.name}</h2></div><strong>₹600<span>/hour</span></strong></div>
            <div className="slot-grid">
              {slots.map(slot => <button key={slot.startTime} disabled={slot.status !== "available"} className={`slot-choice ${slot.status}`} title={slot.status === "available" ? `Book ${formatTime12h(slot.startTime)} - ${formatTime12h(slot.endTime)}; ${slot.remainingCapacity} spaces left` : slot.blockedReason || slot.status} onClick={() => navigate(`/book/${court._id}?date=${date}&start=${slot.startTime}`)}>
                {formatTime12h(slot.startTime)}<small>{slot.status === "available" ? `${slot.remainingCapacity} ${slot.remainingCapacity === 1 ? "space" : "spaces"} left` : slot.status === "full" ? "Full" : slot.blockedReason ? "Tournament" : "Unavailable"}</small>
              </button>)}
            </div>
          </section>
        ))}
      </div>
      <p className="availability-footnote">Opening hours: 5:00 AM – 11:00 PM. Bookings are in one-hour blocks. If your preferred time is unavailable, choose another court above.</p>
      <p><Link to="/my-bookings" className="text-link">View my bookings →</Link></p>
    </main>
  );
}
