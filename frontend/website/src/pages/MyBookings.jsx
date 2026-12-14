
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  const navigate = useNavigate();

  const fetchBookings = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiRequest("/api/bookings/my");
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message);

      // apiRequest clears the session only on a real 401 — a missing
      // token after a failed fetch means the session actually expired.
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

  const cancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this booking?"
    );

    if (!confirmed) return;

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

      {bookings.length === 0 ? (
        <div className="empty-bookings">
          <h2>No bookings yet</h2>
          <p>Your court reservations will appear here.</p>
          <Link to="/courts" className="book-more-btn">
            Explore Courts
          </Link>
        </div>
      ) : (
        <div className="my-bookings-list">
          {bookings.map((booking) => (
            <div className="my-booking-card" key={booking._id}>
              <div className="my-booking-top">
                <div>
                  <h2>
                    {booking.court?.name || "Indoor Pickleball Court"}
                  </h2>
                  <p>Indoor court</p>
                </div>

                <span
                  className={`booking-status ${
                    booking.status === "Confirmed"
                      ? "status-confirmed"
                      : "status-cancelled"
                  }`}
                >
                  {booking.status}
                </span>
              </div>

              <div className="my-booking-details">
                <div>
                  <span>Date</span>
                  <strong>{booking.bookingDate}</strong>
                </div>
                <div>
                  <span>Players sharing</span>
                  <strong>{booking.playerCount || 1}</strong>
                </div>

                <div>
                  <span>Time</span>
                  <strong>{formatTime12h(booking.startTime)} – {formatTime12h(booking.endTime)}</strong>
                </div>


                <div>
                  <span>Your group’s share</span>
                  <strong>₹{booking.totalAmount} (₹{booking.amountPerPlayer} each)</strong>
                </div>
              </div>

              <div className="my-booking-bottom">
                <small>Booking ID: {booking._id}</small>

                {booking.status === "Confirmed" && (
                  <button
                    className="cancel-booking-btn"
                    onClick={() => cancelBooking(booking._id)}
                    disabled={cancellingId === booking._id}
                  >
                    {cancellingId === booking._id
                      ? "Cancelling..."
                      : "Cancel Booking"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyBookings;
