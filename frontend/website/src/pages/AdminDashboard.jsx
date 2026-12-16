import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { apiRequest } from "../services/api";
import { formatTime12h, generateSlotOptions } from "../utils/timeFormat";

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

// Build refund UPI deep link for QR
const buildRefundUpiLink = (playerUpiId, playerName, amount) => {
  if (!playerUpiId || !amount) return "";
  return `upi://pay?pa=${encodeURIComponent(playerUpiId)}&pn=${encodeURIComponent(playerName)}&am=${Number(amount).toFixed(2)}&cu=INR`;
};

// Generate QR code URL via api.qrserver.com (lightweight, no install)
const getQrUrl = (upiLink) => {
  if (!upiLink) return "";
  return `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(upiLink)}`;
};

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
    sponsorEvents: [],
    refundPendingBookings: []
  });
  const [players, setPlayers] = useState([]);
  const [newCourt, setNewCourt] = useState(emptyCourt);
  const [blockingCourtId, setBlockingCourtId] = useState("");
  const [blockForm, setBlockForm] = useState(createEmptyBlockForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  // Refund QR Modal state
  const [refundQrOpen, setRefundQrOpen] = useState(false);
  const [refundQrBooking, setRefundQrBooking] = useState(null);
  const [refundQrPlayerUpiId, setRefundQrPlayerUpiId] = useState("");
  const [refundQrMarkingRefunded, setRefundQrMarkingRefunded] = useState(false);
  const [manualRefundUpiIds, setManualRefundUpiIds] = useState({});
  const [refundUpiCopied, setRefundUpiCopied] = useState(false);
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
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addCourt = async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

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
      setSuccess("Court added successfully.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updateCourt = async court => {
    const name = window.prompt("Court name", court.name);
    if (name === null) return;

    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ name })
      });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updateCourtPrice = async court => {
    const answer = window.prompt("Hourly rate (₹) for this court", court.hourlyRate ?? 600);
    if (answer === null) return;
    const hourlyRate = Number(answer);
    if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
      setError("Hourly rate must be a positive number.");
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ hourlyRate })
      });
      setSuccess(`Hourly rate updated for ${court.name}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleCourt = async court => {
    setBusy(true);
    try {
      await apiRequest(`/api/courts/${court._id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !court.isActive })
      });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const blockTime = async (court, event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/api/courts/${court._id}/blocks`, {
        method: "POST",
        body: JSON.stringify(blockForm)
      });
      setSuccess(`Blocked time added for ${court.name}.`);
      setBlockingCourtId("");
      setBlockForm(createEmptyBlockForm());
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const unblockTime = async (court, block) => {
    if (!window.confirm(`Unblock ${court.name} on ${block.date} from ${block.startTime} to ${block.endTime}?`)) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/api/courts/${court._id}/blocks/${block._id}`, { method: "DELETE" });
      setSuccess(`Blocked time removed from ${court.name}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const cancelBooking = async id => {
    if (!window.confirm("Cancel this booking?")) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/api/bookings/${id}/cancel`, { method: "PATCH" });
      setSuccess("Booking cancelled.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updatePaymentStatus = async (booking, paymentStatus, extraBody = {}) => {
    const playerName = booking.user?.name || "this player";
    const verb = paymentStatus === "Paid"
      ? `Mark ${playerName}'s booking as paid`
      : paymentStatus === "Refunded"
        ? `Mark ${playerName}'s booking as refunded`
        : `Mark ${playerName}'s booking as unpaid`;
    if (!window.confirm(`${verb}?`)) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await apiRequest(`/api/admin/bookings/${booking._id}/payment-status`, {
        method: "PATCH",
        body: JSON.stringify({ paymentStatus, ...extraBody })
      });
      setSuccess(paymentStatus === "Paid"
        ? "Booking marked as paid."
        : paymentStatus === "Refunded"
          ? "Booking marked as refunded."
          : "Booking marked as unpaid.");
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">ADMIN DASHBOARD</h1>
      <p className="page-description">Manage indoor courts, bookings, registered players, tournaments and community links.</p>
      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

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

      {data.refundPendingBookings?.length > 0 && (
        <section className="admin-section refund-pending-section">
          <h2>Refunds Pending</h2>
          <p>These bookings were cancelled after payment. Verify and mark refunded once returned to the player.</p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Player</th><th>Court</th><th>Date</th><th>Time</th><th>Paid Amount</th><th>Player UPI ID</th><th>UPI Reference</th><th>Phone</th><th>Action</th></tr>
              </thead>
              <tbody>
                {data.refundPendingBookings.map(booking => (
                  <tr key={booking._id}>
                    <td>{booking.user?.name || "Player"}<small>{booking.user?.email}</small></td>
                    <td>{booking.court?.name || "—"}</td>
                    <td>{booking.bookingDate}</td>
                    <td>{formatTime12h(booking.startTime)}–{formatTime12h(booking.endTime)}</td>
                    <td><strong>₹{Number(booking.paidAmount || 0).toLocaleString("en-IN")}</strong></td>
                    <td>
                      {booking.playerUpiId ? (
                        <code>{booking.playerUpiId}</code>
                      ) : (
                        <input
                          type="text"
                          className="booking-input"
                          placeholder="Enter UPI ID"
                          value={manualRefundUpiIds[booking._id] || ""}
                          onChange={e => setManualRefundUpiIds(current => ({ ...current, [booking._id]: e.target.value }))}
                          style={{ maxWidth: "200px" }}
                          disabled={busy}
                        />
                      )}
                    </td>
                    <td><code>{booking.upiReference || "—"}</code></td>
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
                      {(() => {
                        const manualUpiId = String(manualRefundUpiIds[booking._id] || "").trim();
                        const effectiveUpiId = booking.playerUpiId || manualUpiId;
                        return effectiveUpiId ? (
                          <>
                            <button
                              type="button"
                              className="table-action"
                              disabled={busy || refundQrMarkingRefunded}
                              onClick={() => {
                                setRefundQrBooking(booking);
                                setRefundQrPlayerUpiId(effectiveUpiId);
                                setRefundUpiCopied(false);
                                setRefundQrOpen(true);
                              }}
                              aria-label={`Scan QR to refund ${booking.user?.name || "player"}`}
                              title="Scan QR to refund"
                            >
                              Scan QR to Refund
                            </button>{" "}
                            <button
                              type="button"
                              className="table-action"
                              disabled={busy || refundQrMarkingRefunded}
                              onClick={() => updatePaymentStatus(booking, "Refunded", { playerUpiId: effectiveUpiId })}
                              aria-label={`Mark refund completed for ${booking.user?.name || "player"}`}
                              title="Mark refund completed"
                            >
                              Mark Refunded
                            </button>
                          </>
                        ) : (
                          <span className="muted">Add UPI ID to enable QR refund</span>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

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
                    {booking.paymentStatus === "Paid" ? "Paid" :
                     booking.paymentStatus === "PendingVerification" ? `Pending Verification${booking.upiReference ? ` (Ref: ${booking.upiReference})` : ""}` :
                     booking.paymentStatus === "RefundPending" ? `Refund Pending (₹${Number(booking.paidAmount || 0).toLocaleString("en-IN")})` :
                     booking.paymentStatus === "Refunded" ? `Refunded (₹${Number(booking.paidAmount || 0).toLocaleString("en-IN")})` :
                     "Unpaid"}
                    <small>
                      {booking.paymentMethod === "UPI" ? "UPI" : "Pay at venue"}
                      {booking.paymentStatus === "Paid" && booking.paidAmount != null ? ` · ₹${booking.paidAmount} collected` : ""}
                      {(booking.paymentStatus === "RefundPending" || booking.paymentStatus === "Refunded") && booking.paidAmount != null ? ` · ₹${booking.paidAmount} paid` : ""}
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
                    {booking.paymentStatus === "Unpaid" || booking.paymentStatus === "PendingVerification" ? (
                      <button
                        type="button"
                        className="table-action"
                        disabled={busy}
                        onClick={() => updatePaymentStatus(booking, "Paid")}
                        aria-label={`Verify and mark booking paid for ${booking.user?.name || "player"}`}
                        title="Verify payment and mark paid"
                      >
                        Verify & Mark Paid
                      </button>
                    ) : booking.paymentStatus === "Paid" ? (
                      <button
                        type="button"
                        className="table-action payment-action"
                        disabled={busy}
                        onClick={() => updatePaymentStatus(booking, "Unpaid")}
                        aria-label={`Mark booking unpaid for ${booking.user?.name || "player"}`}
                        title="Mark unpaid"
                      >
                        Mark Unpaid
                      </button>
                    ) : booking.paymentStatus === "RefundPending" ? (
                      <button
                        type="button"
                        className="table-action"
                        disabled={busy}
                        onClick={() => updatePaymentStatus(booking, "Refunded")}
                        aria-label={`Mark refund completed for ${booking.user?.name || "player"}`}
                        title="Mark refund completed"
                      >
                        Mark Refunded
                      </button>
                    ) : (
                      // Refunded - no action needed
                      <span className="muted">—</span>
                    )}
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.bookings.length === 0 && <p>No bookings yet.</p>}
        </div>
      </section>

      {/* Refund QR Modal */}
      {refundQrOpen && refundQrBooking && (
        <div className="modal-overlay" onClick={() => { setRefundQrOpen(false); setRefundQrBooking(null); setRefundQrPlayerUpiId(""); }}>
          <div className="modal-content refund-qr-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Refund via UPI QR</h3>
              <button type="button" className="modal-close" onClick={() => { setRefundQrOpen(false); setRefundQrBooking(null); setRefundQrPlayerUpiId(""); }} aria-label="Close modal">&times;</button>
            </div>
            <div className="modal-body">
              <p>Scan this QR with any UPI app (GPay, PhonePe, Paytm, etc.) to refund <strong>{refundQrBooking.user?.name || "the player"}</strong>.</p>
              <div className="refund-qr-details">
                <div><strong>Player:</strong> {refundQrBooking.user?.name || "—"}</div>
                <div className="refund-upi-row">
                  <span><strong>UPI ID:</strong> <code>{refundQrPlayerUpiId}</code></span>
                  <button
                    type="button"
                    className="table-action"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(refundQrPlayerUpiId);
                        setRefundUpiCopied(true);
                        window.setTimeout(() => setRefundUpiCopied(false), 2000);
                      } catch {}
                    }}
                  >
                    {refundUpiCopied ? "Copied" : "Copy UPI ID"}
                  </button>
                </div>
                <div><strong>Amount:</strong> ₹{Number(refundQrBooking.paidAmount || 0).toLocaleString("en-IN")}</div>
                <div><strong>Court:</strong> {refundQrBooking.court?.name || "—"}</div>
                <div><strong>Date:</strong> {refundQrBooking.bookingDate} · {formatTime12h(refundQrBooking.startTime)}–{formatTime12h(refundQrBooking.endTime)}</div>
              </div>
              {(() => {
                const upiLink = buildRefundUpiLink(refundQrPlayerUpiId, refundQrBooking.user?.name || "Player", refundQrBooking.paidAmount);
                const qrUrl = getQrUrl(upiLink);
                return qrUrl ? (
                  <div className="refund-qr-image">
                    <img src={qrUrl} alt={`Refund QR for ₹${Number(refundQrBooking.paidAmount || 0).toFixed(2)} to ${refundQrPlayerUpiId}`} />
                    {upiLink && <p><a href={upiLink} target="_blank" rel="noopener noreferrer">Open in GPay / PhonePe / Paytm</a></p>}
                  </div>
                ) : (
                  <p className="error-message">Unable to generate QR — UPI ID or amount missing.</p>
                );
              })()}
            </div>
            <div className="modal-footer">
              <button type="button" className="cancel-booking-btn" onClick={() => { setRefundQrOpen(false); setRefundQrBooking(null); setRefundQrPlayerUpiId(""); }} disabled={refundQrMarkingRefunded}>Cancel</button>
              <button
                type="button"
                className="primary-button"
                onClick={async () => {
                  setRefundQrMarkingRefunded(true);
                  try {
                    await apiRequest(`/api/admin/bookings/${refundQrBooking._id}/payment-status`, {
                      method: "PATCH",
                      body: JSON.stringify({ paymentStatus: "Refunded", playerUpiId: refundQrPlayerUpiId })
                    });
                    setSuccess("Refund marked as completed.");
                    await load();
                  } catch (err) {
                    setError(err.message);
                  } finally {
                    setRefundQrMarkingRefunded(false);
                    setRefundQrOpen(false);
                    setRefundQrBooking(null);
                    setRefundQrPlayerUpiId("");
                    setRefundUpiCopied(false);
                  }
                }}
                disabled={refundQrMarkingRefunded}
              >
                {refundQrMarkingRefunded ? "Marking Refunded..." : "Done — Mark Refunded"}
              </button>
            </div>
          </div>
        </div>
      )}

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
