
import { useEffect, useState, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";
import FeedbackMessage from "../components/FeedbackMessage";
import { getToken } from "../utils/auth";

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState("");
  const [bookingFeedback, setBookingFeedback] = useState({});
  const [cancellingId, setCancellingId] = useState(null);
  const [activeFilter, setActiveFilter] = useState("upcoming"); // "upcoming" | "cancelled" | "all"

  const navigate = useNavigate();
  const location = useLocation();

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setLoadError("");

      const data = await apiRequest("/api/bookings/my");
      setBookings(data.bookings || []);
    } catch (err) {
      setLoadError(err.message);

      if (err.status === 401 || !getToken()) {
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
    if (location.state?.successMessage) setSuccess(location.state.successMessage);
  }, [location.state]);

  const cancelBooking = async (bookingId, booking) => {
    const bookingDateTime = new Date(`${booking.bookingDate}T${booking.startTime}`);
    const isPast = bookingDateTime < new Date();
    const isPaid = booking.paymentStatus === "Paid";
    const isPaymentNotCollected = booking.paymentStatus === "Mock";

    let confirmMessage = "Are you sure you want to cancel this booking?";
    if (isPaid) {
      confirmMessage += "\n\nRazorpay will process the refund after cancellation. If it cannot be completed, the booking will remain marked Paid and you should contact the venue.";
    }
    if (isPaymentNotCollected) {
      confirmMessage += "\n\nPayment was not collected for this booking; no refund is due.";
    }
    if (isPast) {
      confirmMessage += "\n\nThis booking has already passed.";
    }

    const confirmed = window.confirm(confirmMessage);

    if (!confirmed) return;
    if (isPast) return;

    setBookingFeedback(current => {
      const next = { ...current };
      delete next[bookingId];
      return next;
    });
    try {
      setCancellingId(bookingId);

      const result = await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: "PATCH"
      });

      await fetchBookings();
      setBookingFeedback(current => ({
        ...current,
        [bookingId]: {
          type: result.refundFailed ? "error" : "success",
          message: result.message || "Booking cancelled."
        }
      }));
    } catch (err) {
      setBookingFeedback(current => ({
        ...current,
        [bookingId]: { type: "error", message: err.message }
      }));
    } finally {
      setCancellingId(null);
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
    return (
      <div className="bookings-page">
        <div className="bookings-heading">
          <p className="section-tag">YOUR ACTIVITY</p>
          <h1>My Bookings</h1>
          <p>Manage your upcoming pickleball sessions.</p>
        </div>
        <section className="booking-results">
          <div className="skeleton-card" style={{ padding: 20 }}>
            <div className="skeleton-row skeleton-row-first" style={{ width: "70%" }} />
            <div className="skeleton-row skeleton-row-mid" style={{ width: "50%" }} />
            <div className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bookings-page">
      <style>{`
        .bookings-page .section-tag {
          font-family: var(--font-mono) !important;
          letter-spacing: 0.12em !important;
          text-transform: uppercase !important;
        }
        .bookings-page h1 {
          font-family: var(--font-display) !important;
          font-weight: 900 !important;
          font-style: italic !important;
          text-transform: uppercase !important;
          letter-spacing: -0.02em !important;
        }
        .bookings-page .filter-count,
        .bookings-page .date-with-pill strong,
        .bookings-page .detail-item strong,
        .bookings-page .my-booking-details strong {
          font-family: var(--font-mono) !important;
        }
        .empty-bookings {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          text-align: center !important;
          padding: 3rem 1.5rem !important;
          width: 100% !important;
        }
        .booking-filter-tabs {
          flex-wrap: wrap !important;
          gap: 0.65rem !important;
        }
      `}</style>
      <div className="bookings-heading">
        <div>
          <p className="section-tag">YOUR ACTIVITY</p>
          <h1>MY BOOKINGS</h1>
          <p>Manage your upcoming pickleball sessions.</p>
        </div>

        <Link to="/courts" className="book-more-btn">
          + Book a Court
        </Link>
      </div>

      <section className="booking-results">
        <FeedbackMessage>{loadError}</FeedbackMessage>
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

      {Object.entries(bookingFeedback)
        .filter(([bookingId]) => !filteredBookings.some(booking => booking._id === bookingId))
        .map(([bookingId, notice]) => (
          <FeedbackMessage key={bookingId} type={notice.type}>{notice.message}</FeedbackMessage>
        ))}

      {filteredBookings.length === 0 ? (loadError ? null : (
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
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.85rem", marginTop: "1.5rem" }}>
            {activeFilter !== "all" && filterCounts.all > 0 && (
              <button
                className="book-more-btn"
                onClick={() => setActiveFilter("all")}
                style={{
                  background: "transparent",
                  border: "1.5px solid rgba(255, 255, 255, 0.2)",
                  color: "#F4F3EE",
                  borderRadius: "9999px",
                }}
              >
                View All Bookings
              </button>
            )}
            <Link
              to="/courts"
              className="book-more-btn"
              style={{
                background: "#D4FF59",
                color: "#090D0E",
                fontWeight: 700,
                borderRadius: "9999px",
                textDecoration: "none",
              }}
            >
              Book a Court →
            </Link>
          </div>
        </div>
      )) : (
        <div className="my-bookings-list">
          {filteredBookings.map((booking) => {
            const isPaymentNotCollected = booking.paymentStatus === "Mock";
            const paymentStatus = isPaymentNotCollected
              ? "Not collected"
              : booking.paymentStatus || "Paid";
            const statusLower = (booking.status || "").toLowerCase();
            const isConfirmed = statusLower === "confirmed";
            const isCancelled = statusLower === "cancelled";
            const totalAmount = Number(booking.totalAmount) || 0;
            const amountPerPlayer = Number(booking.amountPerPlayer) || 0;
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
                    <span className={`payment-status ${isPaymentNotCollected ? "payment-unpaid" : "payment-paid"}`}>
                      {paymentStatus}
                    </span>
                    {booking.razorpayPaymentId && (
                      <code className="razorpay-payment-id">Payment ID: {booking.razorpayPaymentId}</code>
                    )}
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
                    {statusLower === "pending" && !isPast && !isCancelled && (
                      <button
                        className="cancel-booking-btn"
                        onClick={() => cancelBooking(booking._id, booking)}
                        disabled={cancellingId === booking._id}
                      >
                        {cancellingId === booking._id
                          ? "Cancelling..."
                          : "Cancel Pending"}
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
                {bookingFeedback[booking._id] && (
                  <FeedbackMessage type={bookingFeedback[booking._id].type}>
                    {bookingFeedback[booking._id].message}
                  </FeedbackMessage>
                )}
              </div>
            );
          })}
        </div>
      )}
      </section>
    </div>
  );
}

export default MyBookings;
