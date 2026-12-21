import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { apiRequest } from "../services/api";
import { formatTime12h, generateSlotOptions } from "../utils/timeFormat";
import FeedbackMessage from "../components/FeedbackMessage";

const emptyCourt = { name: "", hourlyRate: 600 };
const formatCurrency = amount => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const monthLabel = month => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
const getTodayDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const blockTimeOptions = generateSlotOptions(5, 23);
const createEmptyBlockForm = () => ({
  date: getTodayDate(),
  startTime: blockTimeOptions[0],
  endTime: blockTimeOptions[1],
  reason: "Maintenance"
});

export default function AdminDashboard() {
  const [data, setData] = useState({
    courts: [],
    bookings: [],
    playerCount: 0,
    revenue: 0,
    totalBookedValue: 0,
    collectedRevenue: 0,
    currentMonthRevenue: 0,
    monthlyRevenue: [],
    onlineRegistrations: [],
    sponsorEvents: []
  });
  const [players, setPlayers] = useState([]);
  const [newCourt, setNewCourt] = useState(emptyCourt);
  const [blockingCourtId, setBlockingCourtId] = useState("");
  const [blockForm, setBlockForm] = useState(createEmptyBlockForm);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState({});
  const [busy, setBusy] = useState(false);

  const showFeedback = (key, type, message) => {
    setFeedback(current => ({ ...current, [key]: { type, message } }));
  };
  const clearFeedback = key => {
    setFeedback(current => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };
  const renderFeedback = key => {
    const notice = feedback[key];
    return notice && <FeedbackMessage type={notice.type}>{notice.message}</FeedbackMessage>;
  };

  const monthlyRevenue = data.monthlyRevenue || [];
  const maxMonthlyRevenue = Math.max(1, ...monthlyRevenue.map(item => Number(item.revenue) || 0));
  const onlineRegistrations = data.onlineRegistrations || [];
  const sponsorEvents = data.sponsorEvents || [];

  const load = async () => {
    try {
      const [dashboard, playerData] = await Promise.all([
        apiRequest("/api/admin/dashboard"),
        apiRequest("/api/admin/players")
      ]);
      setData(dashboard);
      setPlayers(playerData.players || []);
      setLoadError("");
    } catch (requestError) {
      setLoadError(requestError.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addCourt = async event => {
    event.preventDefault();
    setBusy(true);
    clearFeedback("addCourt");

    try {
      const result = await apiRequest("/api/courts", {
        method: "POST",
        body: JSON.stringify(newCourt)
      });

      if (!result.court) {
        throw new Error("The server did not return the saved court");
      }

      setData(current => ({
        ...current,
        courts: [...current.courts, result.court].sort((first, second) => first.name.localeCompare(second.name))
      }));
      setNewCourt({ ...emptyCourt });
      showFeedback("addCourt", "success", "Court added successfully.");
      await load();
    } catch (requestError) {
      showFeedback("addCourt", "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updateCourt = async court => {
    const name = window.prompt("Court name", court.name);
    if (name === null) return;

    const key = `court:${court._id}`;
    clearFeedback(key);
    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ name })
      });
      await load();
      showFeedback(key, "success", `Court name updated for ${court.name}.`);
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updateCourtPrice = async court => {
    const answer = window.prompt("Hourly rate (₹) for this court", court.hourlyRate ?? 600);
    if (answer === null) return;
    const key = `court:${court._id}`;
    const hourlyRate = Number(answer);
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      showFeedback(key, "error", "Hourly rate must be a positive number.");
      return;
    }

    setBusy(true);
    clearFeedback(key);
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ hourlyRate })
      });
      showFeedback(key, "success", `Hourly rate updated for ${court.name}.`);
      await load();
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleCourt = async court => {
    const key = `court:${court._id}`;
    clearFeedback(key);
    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !court.isActive })
      });
      await load();
      showFeedback(key, "success", `${court.name} ${court.isActive ? "deactivated" : "activated"}.`);
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const blockTime = async (court, event) => {
    event.preventDefault();
    const key = `court:${court._id}`;
    clearFeedback(key);
    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}/blocks`, {
        method: "POST",
        body: JSON.stringify(blockForm)
      });
      showFeedback(key, "success", `Blocked time added for ${court.name}.`);
      setBlockingCourtId("");
      setBlockForm(createEmptyBlockForm());
      await load();
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const unblockTime = async (court, block) => {
    if (!window.confirm(`Unblock ${court.name} on ${block.date} from ${block.startTime} to ${block.endTime}?`)) return;
    const key = `court:${court._id}`;
    clearFeedback(key);
    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}/blocks/${block._id}`, { method: "DELETE" });
      showFeedback(key, "success", `Blocked time removed from ${court.name}.`);
      await load();
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = async id => {
    if (!window.confirm("Cancel this booking?")) return;
    const key = `booking:${id}`;
    clearFeedback(key);
    setBusy(true);
    try {
      const result = await apiRequest(`/api/bookings/${id}/cancel`, { method: "PATCH" });
      await load();
      showFeedback(key, result.refundFailed ? "error" : "success", result.message || "Booking cancelled.");
    } catch (requestError) {
      showFeedback(key, "error", requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">ADMIN DASHBOARD</h1>
      <p className="page-description">Manage indoor courts, bookings, registered players, tournaments and community links.</p>

      <section className="admin-section admin-overview">
        <h2>Overview</h2>
        <FeedbackMessage>{loadError}</FeedbackMessage>
        <div className="admin-stats">
          <article>
            <span>Active courts</span>
            <strong>{data.courts.filter(court => court.isActive).length}</strong>
          </article>
          <article>
            <span>Registered players</span>
            <strong>{data.playerCount}</strong>
          </article>
          <article>
            <span>This month’s revenue</span>
            <strong>{formatCurrency(data.currentMonthRevenue)}</strong>
          </article>
          <article>
            <span>Total booked value</span>
            <strong>{formatCurrency(data.totalBookedValue ?? data.revenue)}</strong>
          </article>
          <article>
            <span>Collected revenue</span>
            <strong>{formatCurrency(data.collectedRevenue)}</strong>
          </article>
        </div>
      </section>

      <section className="admin-section revenue-section">
        <h2>Monthly revenue</h2>
        <p>Confirmed booking revenue for the last 12 months.</p>
        <svg className="revenue-chart" viewBox="0 0 720 220" role="img" aria-label="Monthly confirmed booking revenue chart">
          <line x1="20" y1="165" x2="700" y2="165" />
          {monthlyRevenue.map((item, index) => {
            const height = (Number(item.revenue) || 0) / maxMonthlyRevenue * 130;
            const x = 25 + index * 56;
            return (
              <g key={item.month}>
                <title>{`${monthLabel(item.month)}: ${formatCurrency(item.revenue)}`}</title>
                <rect x={x} y={165 - height} width="30" height={height} rx="4" />
                <text x={x + 15} y="190" textAnchor="middle">{monthLabel(item.month)}</text>
              </g>
            );
          })}
        </svg>
      </section>

      <section className="admin-section">
        <h2>Add a court</h2>
        <form className="admin-court-form" onSubmit={addCourt}>
          <label>
            Court name
            <input
              className="booking-input"
              value={newCourt.name}
              onChange={event => setNewCourt({ ...newCourt, name: event.target.value })}
              required
            />
          </label>
          <label>
            Hourly rate (₹)
            <input
              className="booking-input"
              type="number"
              min="1"
              step="1"
              value={newCourt.hourlyRate}
              onChange={event => setNewCourt({ ...newCourt, hourlyRate: event.target.value })}
            />
          </label>
          <button className="primary-button" disabled={busy} style={{ alignSelf: "end" }}>
            {busy ? "Saving..." : "Add court"}
          </button>
          {feedback.addCourt && (
            <div className="admin-form-feedback">{renderFeedback("addCourt")}</div>
          )}
        </form>
      </section>

      <section className="admin-section">
        <div className="admin-section-title">
          <h2>Court management</h2>
          <span>Price per court</span>
        </div>
        <div className="admin-court-grid">
          {data.courts.map(court => (
            <article className="admin-court" key={court._id}>
              <div>
                <h3>{court.name}</h3>
                <p>Indoor court</p>
                <p className="admin-status">{court.isActive ? "Active and bookable" : "Hidden from players"}</p>
                <strong>{formatCurrency(court.hourlyRate ?? 600)} / hour</strong>
                {court.blockedSlots?.length > 0 && (
                  <details className="court-blocked-times">
                  <summary>
                    <CalendarClock size={16} aria-hidden="true" />
                    <span>Blocked times ({court.blockedSlots.length})</span>
                  </summary>
                    <ul>
                      {court.blockedSlots.map(block => (
                        <li key={block._id}>
                          <span>{block.date} · {formatTime12h(block.startTime)}–{formatTime12h(block.endTime)}</span>
                          <span className="court-block-reason">{block.reason || "Unavailable"}</span>
                          <button
                            type="button"
                            className="table-action"
                            disabled={busy}
                            onClick={() => unblockTime(court, block)}
                          >
                            Unblock
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
              <div className="admin-actions">
                <button disabled={busy} onClick={() => updateCourt(court)}>Edit name</button>
                <button disabled={busy} onClick={() => updateCourtPrice(court)}>Edit price</button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setBlockingCourtId(current => current === court._id ? "" : court._id)}
                >
                  {court.blockedSlots?.length ? "Block another time" : "Block time"}
                </button>
                <button
                  className={court.isActive ? "danger-action" : ""}
                  disabled={busy}
                  onClick={() => toggleCourt(court)}
                >
                  {court.isActive ? "Deactivate" : "Activate"}
                </button>
              </div>
              {renderFeedback(`court:${court._id}`)}
              {blockingCourtId === court._id && (
                <form className="court-block-form" onSubmit={event => blockTime(court, event)}>
                  <label>
                    Date
                    <input
                      className="booking-input"
                      type="date"
                      min={getTodayDate()}
                      value={blockForm.date}
                      onChange={event => setBlockForm({ ...blockForm, date: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Start time
                    <select
                      className="booking-input"
                      value={blockForm.startTime}
                      onChange={event => {
                        const startTime = event.target.value;
                        const validEndTimes = blockTimeOptions.filter(time => time > startTime);
                        setBlockForm({
                          ...blockForm,
                          startTime,
                          endTime: validEndTimes.includes(blockForm.endTime) ? blockForm.endTime : validEndTimes[0]
                        });
                      }}
                    >
                      {blockTimeOptions.slice(0, -1).map(time => <option key={time} value={time}>{formatTime12h(time)}</option>)}
                    </select>
                  </label>
                  <label>
                    End time
                    <select
                      className="booking-input"
                      value={blockForm.endTime}
                      onChange={event => setBlockForm({ ...blockForm, endTime: event.target.value })}
                    >
                      {blockTimeOptions.filter(time => time > blockForm.startTime).map(time => <option key={time} value={time}>{formatTime12h(time)}</option>)}
                    </select>
                  </label>
                  <label>
                    Reason
                    <select
                      className="booking-input"
                      value={blockForm.reason}
                      onChange={event => setBlockForm({ ...blockForm, reason: event.target.value })}
                    >
                      <option value="Maintenance">Maintenance</option>
                      <option value="Private event">Private event</option>
                      <option value="Cleaning">Cleaning</option>
                      <option value="Unavailable">Unavailable</option>
                    </select>
                  </label>
                  <div className="managed-actions">
                    <button className="primary-button" disabled={busy}>Save blocked time</button>
                    <button type="button" className="table-action" disabled={busy} onClick={() => setBlockingCourtId("")}>Close</button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <h2>All bookings</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Player</th><th>Court</th><th>Date</th><th>Time</th><th>Players</th><th>Total</th><th>Status</th><th>Payment</th><th>Phone</th><th>Action</th></tr>
            </thead>
            <tbody>
              {data.bookings.map(booking => (
                <tr key={booking._id}>
                  <td>{booking.user?.name || "Player"}<small>{booking.user?.email}</small></td>
                  <td>{booking.court?.name || "—"}</td>
                  <td>{booking.bookingDate}</td>
                  <td>{formatTime12h(booking.startTime)}–{formatTime12h(booking.endTime)}</td>
                  <td>{booking.playerCount || 1}</td>
                  <td>₹{booking.totalAmount}</td>
                  <td>{booking.status}</td>
                  <td className="admin-payment-cell">
                    <span className={`payment-status ${booking.paymentStatus === "Mock" ? "payment-mock" : "payment-paid"}`}>
                      {booking.paymentStatus === "Mock" ? "Mock · not charged" : booking.paymentStatus || "Paid"}
                    </span>
                    {booking.razorpayPaymentId && <small>Payment ID: <code>{booking.razorpayPaymentId}</code></small>}
                    <small>
                      {booking.paymentMethod === "Mock" ? "Mock mode" : "Razorpay"}
                      {booking.paidAmount != null ? ` · ₹${booking.paidAmount} ${booking.paymentMethod === "Mock" ? "simulated" : "paid"}` : ""}
                    </small>
                  </td>
                  <td>
                    {booking.user?.phone ? (
                      <>
                        <a href={`tel:${booking.user.phone}`} className="phone-link">📞 {booking.user.phone}</a>
                        <a href={`https://wa.me/91${booking.user.phone}`} target="_blank" rel="noopener noreferrer" className="phone-link whatsapp">💬 WhatsApp</a>
                      </>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    {booking.status === "Confirmed" && (
                      <button
                        type="button"
                        className="table-action payment-action"
                        disabled={busy}
                        onClick={() => cancelBooking(booking._id)}
                        aria-label={`Cancel booking for ${booking.user?.name || "player"}`}
                        title="Cancel booking"
                      >
                        Cancel
                      </button>
                    )}
                    {renderFeedback(`booking:${booking._id}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.bookings.length === 0 && <p>No bookings yet.</p>}
        </div>
      </section>

      <section className="admin-section">
        <h2>Registered players</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Name</th><th>Email</th><th>Skill level</th><th>Joined</th></tr></thead>
            <tbody>
              {players.map(player => (
                <tr key={player._id}>
                  <td>{player.name}</td>
                  <td>{player.email}</td>
                  <td>{player.skillLevel || "—"}</td>
                  <td>{new Date(player.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-section">
        <h2>Online tournament registrations</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr><th>Player</th><th>Email</th><th>Tournament</th><th>Category</th><th>Partner</th><th>Phone</th><th>Registered</th></tr>
            </thead>
            <tbody>
              {onlineRegistrations.map(entry => {
                const category = entry.event?.categories?.find(item => item.key === entry.categoryKey);
                return (
                  <tr key={entry._id}>
                    <td>{entry.user?.name || entry.playerName}</td>
                    <td>{entry.user?.email || "—"}</td>
                    <td>{entry.event?.title || "Tournament removed"}</td>
                    <td>{category?.name || "—"}</td>
                    <td>{entry.partnerName || "—"}</td>
                    <td>
                      {entry.phone ? (
                        <>
                          <a href={`tel:${entry.phone}`} className="phone-link">📞 {entry.phone}</a>
                          <a href={`https://wa.me/91${entry.phone}`} target="_blank" rel="noopener noreferrer" className="phone-link whatsapp">💬 WhatsApp</a>
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>{new Date(entry.createdAt).toLocaleDateString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {onlineRegistrations.length === 0 && <p>No online tournament registrations yet.</p>}
        </div>
      </section>

      <section className="admin-section">
        <h2>Tournament sponsors</h2>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Tournament</th><th>Sponsor</th><th>Contribution</th></tr></thead>
            <tbody>
              {sponsorEvents.flatMap(event => (event.sponsors || []).map(sponsor => (
                <tr key={`${event._id}-${sponsor.name}`}>
                  <td>{event.title}</td>
                  <td>{sponsor.name}</td>
                  <td>{formatCurrency(sponsor.contributionAmount)}</td>
                </tr>
              )))}
            </tbody>
          </table>
          {sponsorEvents.length === 0 && <p>No tournament sponsors have been added.</p>}
        </div>
      </section>
    </main>
  );
}
