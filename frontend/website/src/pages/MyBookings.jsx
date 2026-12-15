
import { useEffect, useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";
import UpiPaymentPanel, { buildUpiLink, VENUE_UPI_ID } from "../components/UpiPaymentPanel";
import { getStoredUser } from "../utils/auth";

const paymentLabel = status => ({
  Unpaid: "Payment due",
  PendingVerification: "UPI pending verification",
  Paid: "Paid",
  RefundPending: "Refund pending",
  Refunded: "Refunded"
}[status] || status || "Payment due");

const paymentClass = status => status === "Paid"
  ? "payment-paid"
  : status === "PendingVerification" ? "payment-pending"
  : status === "RefundPending" ? "payment-pending"
  : status === "Refunded" ? "payment-paid"
  : "payment-unpaid";

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [upiInputs, setUpiInputs] = useState({});
  const [playerUpiIdInputs, setPlayerUpiIdInputs] = useState({});
  const [savedUpiId, setSavedUpiId] = useState(() => getStoredUser()?.upiId || "");
  const [submittingUpiId, setSubmittingUpiId] = useState(null);
  const [openUpiBookingId, setOpenUpiBookingId] = useState(null);
  const [activeFilter, setActiveFilter] = useState("upcoming"); // "upcoming" | "cancelled" | "all"

  const navigate = useNavigate();
  const location = useLocation();

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/api/bookings/my");
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);

      if (err.status === 401 || !localStorage.getItem("token")) {
        navigate("/login");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) return;
    apiRequest("/api/users/me")
      .then(data => { if (data.user?.upiId) setSavedUpiId(data.user.upiId); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!savedUpiId) return;
    setPlayerUpiIdInputs(current => {
      const next = { ...current };
      let changed = false;
      bookings.forEach(booking => {
        if (!String(next[booking._id] || "").trim()) { next[booking._id] = savedUpiId; changed = true; }
      });
      return changed ? next : current;
    });
  }, [bookings, savedUpiId]);

  useEffect(() => {
    if (location.state?.successMessage) setSuccess(location.state.successMessage);
  }, [location.state]);

  const cancelBooking = async (bookingId, booking) => {
    const bookingDateTime = new Date(`${booking.bookingDate}T${booking.startTime}`);
    const isPast = bookingDateTime < new Date();
    const isPaid = booking.paymentStatus === "Paid";

    let confirmMessage = "Are you sure you want to cancel this booking?";
    if (isPaid) {
      confirmMessage += "\n\nThis booking has been paid. Cancellation will require a manual UPI refund from the venue admin — please contact them directly to process your refund.";
    }
    if (isPast) {
      confirmMessage += "\n\nThis booking has already passed.";
    }

    const confirmed = window.confirm(confirmMessage);

    if (!confirmed) return;
    if (isPast) return;

    try {
      setCancellingId(bookingId);

      await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: "PATCH"
      });

      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  const submitUpi = async (booking) => {
    const reference = String(upiInputs[booking._id] || "").trim();
    const playerUpiId = String(playerUpiIdInputs[booking._id] || "").trim();

    if (!/^[a-z0-9.\-_]{2,64}@[a-z]{2,64}$/i.test(playerUpiId)) {
      setError("Enter a valid UPI ID (e.g. name@okicici) — we use it for payment verification and refunds.");
      return;
    }
    if (!/^\d{12}$/.test(reference)) {
      setError("Enter the 12-digit UPI Transaction ID / UTR from your payment app (GPay, PhonePe, etc.).");
      return;
    }

    try {
      setSubmittingUpiId(booking._id);
      setError("");
      const data = await apiRequest(`/api/bookings/${booking._id}/submit-upi`, {
        method: "POST",
        body: JSON.stringify({ upiReference: reference, playerUpiId })
      });
      setSuccess(data.message || "UPI reference submitted. We will verify it shortly.");
      setSavedUpiId(playerUpiId);
      setOpenUpiBookingId(null);
      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingUpiId(null);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getDayLabel = (dateStr) => {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const bookingDay = new Date(date);
    bookingDay.setHours(0, 0, 0, 0);

    if (bookingDay.getTime() === today.getTime()) return "Today";
    if (bookingDay.getTime() === tomorrow.getTime()) return "Tomorrow";
    return date.toLocaleDateString('en-GB', { weekday: 'short' });
  };

  const isBookingPast = (booking) => {
    const bookingDateTime = new Date(`${booking.bookingDate}T${booking.startTime}`);
    return bookingDateTime < new Date();
  };

  // Compute filtered and sorted bookings
  const { upcomingBookings, cancelledBookings, allBookings, filterCounts } = useMemo(() => {
    const now = new Date();

    const upcoming = bookings
      .filter((b) => (b.status || "").toLowerCase() !== "cancelled" && new Date(`${b.bookingDate}T${b.startTime}`) >= now)
      .sort((a, b) => new Date(`${a.bookingDate}T${a.startTime}`) - new Date(`${b.bookingDate}T${b.startTime}`));

    const cancelled = bookings
      .filter((b) => (b.status || "").toLowerCase() === "cancelled")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const past = bookings
      .filter((b) => (b.status || "").toLowerCase() !== "cancelled" && new Date(`${b.bookingDate}T${b.startTime}`) < now)
      .sort((a, b) => new Date(`${b.bookingDate}T${b.startTime}`) - new Date(`${a.bookingDate}T${a.startTime}`));

    const all = [
      ...upcoming,
      ...past,
      ...cancelled,
    ];

    return {
      upcomingBookings: upcoming,
      cancelledBookings: cancelled,
      allBookings: all,
      filterCounts: {
        upcoming: upcoming.length,
        cancelled: cancelled.length,
        all: bookings.length,
      },
    };
  }, [bookings]);

  const getFilteredBookings = () => {
    switch (activeFilter) {
      case "upcoming":
        return upcomingBookings;
      case "cancelled":
        return cancelledBookings;
      case "all":
      default:
        return allBookings;
    }
  };

  const filteredBookings = getFilteredBookings();

  if (loading) {
    return <div className="bookings-page">Loading your bookings...</div>;
  }

  return (
    <div className="bookings-page">
      <div className="bookings-heading">
        <div>
          <p className="section-tag">YOUR ACTIVITY</p>
          <h1>My Bookings</h1>
          <p>Manage your upcoming pickleball sessions.</p>
        </div>

        <Link to="/courts" className="book-more-btn">
          + Book a Court
        </Link>
      </div>

      {error && <div className="booking-error">{error}</div>}
      {success && <div className="booking-success">{success}</div>}

      <div className="booking-filter-tabs">
        <button
          className={`filter-tab ${activeFilter === "upcoming" ? "active" : ""}`}
          onClick={() => setActiveFilter("upcoming")}
        >
          Upcoming <span className="filter-count">{filterCounts.upcoming}</span>
        </button>
        <button
          className={`filter-tab ${activeFilter === "cancelled" ? "active" : ""}`}
          onClick={() => setActiveFilter("cancelled")}
        >
          Cancelled <span className="filter-count">{filterCounts.cancelled}</span>
        </button>
        <button
          className={`filter-tab ${activeFilter === "all" ? "active" : ""}`}
          onClick={() => setActiveFilter("all")}
        >
          All <span className="filter-count">{filterCounts.all}</span>
        </button>
      </div>

      {filteredBookings.length === 0 ? (
        <div className="empty-bookings">
          <h2>
            {activeFilter === "upcoming"
              ? "No upcoming bookings"
              : activeFilter === "cancelled"
              ? "No cancelled bookings"
              : "No bookings yet"}
          </h2>
          <p>
            {activeFilter === "upcoming"
              ? "Your confirmed future sessions will appear here."
              : activeFilter === "cancelled"
              ? "Cancelled bookings will appear here."
              : "Your court reservations will appear here."}
          </p>
          {activeFilter !== "all" && (
            <button className="book-more-btn" onClick={() => setActiveFilter("all")}>
              View All Bookings
            </button>
          )}
          {activeFilter === "all" && (
            <Link to="/courts" className="book-more-btn">
              Explore Courts
            </Link>
          )}
        </div>
      ) : (
        <div className="my-bookings-list">
          {filteredBookings.map((booking) => {
            const paymentStatus = booking.paymentStatus || "Unpaid";
            const statusLower = (booking.status || "").toLowerCase();
            const isConfirmed = statusLower === "confirmed";
            const isCancelled = statusLower === "cancelled";
            const canSubmitUpi = isConfirmed && paymentStatus !== "Paid";
            const totalAmount = Number(booking.totalAmount) || 0;
            const amountPerPlayer = Number(booking.amountPerPlayer) || 0;
            const paidAmount = Number(booking.paidAmount) || totalAmount;
            const isPast = isBookingPast(booking);
            const dayLabel = getDayLabel(booking.bookingDate);
            const isToday = dayLabel === "Today";
            const isTomorrow = dayLabel === "Tomorrow";

            return (
              <div className="my-booking-card" key={booking._id}>
                <div className="my-booking-top">
                  <div>
                    <h2>
                      {booking.court?.name || "Indoor Pickleball Court"}
                    </h2>
                    <p>Indoor court</p>
                  </div>

                  <div className="booking-status-row">
                    <span
                      className={`booking-status ${
                        statusLower === "confirmed"
                          ? "status-confirmed"
                          : "status-cancelled"
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className={`payment-status ${paymentClass(paymentStatus)}`}>
                      {paymentLabel(paymentStatus)}
                    </span>
                  </div>
                </div>

                <div className="my-booking-details">
                  <div className="detail-item date-detail">
                    <span className="detail-label">Date</span>
                    <div className="date-with-pill">
                      <strong>{formatDate(booking.bookingDate)}</strong>
                      <span className={`day-pill ${isToday ? "today" : isTomorrow ? "tomorrow" : "upcoming"}`}>
                        {dayLabel}
                      </span>
                    </div>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Players sharing</span>
                    <strong>{booking.playerCount || 1}</strong>
                  </div>

                  <div className="detail-item">
                    <span className="detail-label">Time</span>
                    <strong>{formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)}</strong>
                  </div>


                  <div className="detail-item">
                    <span className="detail-label">Your group’s share</span>
                    <strong>₹{totalAmount.toFixed(2)} (₹{amountPerPlayer.toFixed(2)} each)</strong>
                  </div>
                </div>

                {canSubmitUpi && (
                  <div className="booking-upi-form">
                    {openUpiBookingId === booking._id ? (
                      <>
                        <UpiPaymentPanel amount={totalAmount}>
                          <label htmlFor={`playerUpiId-${booking._id}`}>Your UPI ID (for payment verification &amp; refunds)</label>
                          <input
                            id={`playerUpiId-${booking._id}`}
                            className="booking-input"
                            placeholder="e.g. name@okicici"
                            value={playerUpiIdInputs[booking._id] || ""}
                            onChange={event => setPlayerUpiIdInputs(current => ({ ...current, [booking._id]: event.target.value }))}
                            required
                          />
                          <label htmlFor={`upi-${booking._id}`}>UPI Transaction ID / UTR (12 digits, required)</label>
                          <input
                            id={`upi-${booking._id}`}
                            className="booking-input"
                            placeholder="12-digit UTR from GPay/PhonePe"
                            value={upiInputs[booking._id] || ""}
                            onChange={event => setUpiInputs(current => ({ ...current, [booking._id]: event.target.value }))}
                            required
                          />
                          <div>
                            <button
                              className="primary-button"
                              onClick={() => submitUpi(booking)}
                              disabled={submittingUpiId === booking._id}
                            >
                              {submittingUpiId === booking._id ? "Submitting..." : `I’ve Paid ₹${totalAmount.toFixed(2)} via UPI`}
                            </button>{" "}
                            <button
                              className="cancel-booking-btn"
                              onClick={() => setOpenUpiBookingId(null)}
                              disabled={submittingUpiId === booking._id}
                            >
                              Close
                            </button>
                          </div>
                        </UpiPaymentPanel>
                      </>
                    ) : (
                      <button
                        className="primary-button"
                        onClick={() => setOpenUpiBookingId(booking._id)}
                      >
                        {paymentStatus === "PendingVerification" ? "Update UPI reference" : "Pay via UPI"}
                      </button>
                    )}
                  </div>
                )}

                <div className="my-booking-bottom">
                  <small>Booking ID: {booking._id}</small>

                  <div className="booking-actions">
                    {isConfirmed && !isPast && !isCancelled && (
                      <button
                        className="cancel-booking-btn"
                        onClick={() => cancelBooking(booking._id, booking)}
                        disabled={cancellingId === booking._id}
                      >
                        {cancellingId === booking._id
                          ? "Cancelling..."
                          : "Cancel Booking"}
                      </button>
                    )}
                    {isPast && !isCancelled && (
                      <span className="completed-badge">Completed</span>
                    )}
                    {isCancelled && (
                      <span className="cancelled-badge">Cancelled</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MyBookings;
