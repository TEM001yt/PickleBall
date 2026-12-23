import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { apiRequest } from "../services/api";
import { formatTime12h } from "../utils/timeFormat";
import { getStoredUser } from "../utils/auth";

const RAZORPAY_CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let razorpayCheckoutPromise;

const loadRazorpayCheckout = () => {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayCheckoutPromise) {
    razorpayCheckoutPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = RAZORPAY_CHECKOUT_URL;
      script.async = true;
      script.onload = () => {
        if (window.Razorpay) {
          resolve();
        } else {
          razorpayCheckoutPromise = null;
          script.remove();
          reject(new Error("Razorpay Checkout could not be initialized. Please try again."));
        }
      };
      script.onerror = () => {
        razorpayCheckoutPromise = null;
        script.remove();
        reject(new Error("Unable to load Razorpay Checkout. Check your connection and try again."));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayCheckoutPromise;
};

const formatDate = date => {
  if (!date) return "";
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

export default function Payment() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const booking = state?.booking;
  const summary = state?.summary;
  const [amount, setAmount] = useState(summary?.total || 0);
  const [paymentMode, setPaymentMode] = useState("mock");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!booking || !summary) {
    return <main className="page-container">
      <h1 className="page-title">PAYMENT DETAILS EXPIRED</h1>
      <p>Your booking details are no longer available. Choose a court and time to continue.</p>
      <button className="primary-button" onClick={() => navigate("/courts")}>Browse courts</button>
    </main>;
  }

  const handlePayment = async () => {
    setError("");
    setSubmitting(true);

    try {
      const order = await apiRequest("/api/bookings/razorpay/order", {
        method: "POST",
        body: JSON.stringify(booking)
      });
      setAmount(order.amount / 100);
      setPaymentMode(order.paymentMode || "mock");
      if (order.paymentMode === "mock") {
        const data = await apiRequest("/api/bookings", {
          method: "POST",
          body: JSON.stringify({ bookingId: order.bookingId, mock: true })
        });
        navigate("/my-bookings", { state: { successMessage: data.message } });
        return;
      }
      if (order.paymentMode !== "razorpay") {
        throw new Error("Secure payment is unavailable. Please contact the venue.");
      }

      await loadRazorpayCheckout();
      let paymentHandled = false;
      let paymentFailureHandled = false;
      const user = getStoredUser();
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "The Courtyard",
        description: `${summary.courtName} court booking`,
        order_id: order.orderId,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
          contact: booking.phone
        },
        theme: { color: "#84cc16" },
        modal: {
          ondismiss: () => {
            if (!paymentHandled) {
              if (!paymentFailureHandled) {
                setError("Checkout was closed before payment completed. You can try again.");
              }
              setSubmitting(false);
            }
          }
        },
        handler: async payment => {
          paymentHandled = true;
          try {
            const data = await apiRequest("/api/bookings", {
              method: "POST",
              body: JSON.stringify({
                bookingId: order.bookingId,
                razorpayOrderId: payment.razorpay_order_id || order.orderId,
                razorpayPaymentId: payment.razorpay_payment_id,
                razorpaySignature: payment.razorpay_signature
              })
            });
            navigate("/my-bookings", { state: { successMessage: data.message } });
          } catch (bookingError) {
            setError(`Payment was received, but we couldn't confirm your booking. ${bookingError.message} Please contact the venue if you were charged.`);
            setSubmitting(false);
          }
        }
      });

      checkout.on("payment.failed", response => {
        paymentFailureHandled = true;
        const reason = response.error?.description;
        setError(`Payment could not be completed${reason ? `: ${reason}` : ""}. Please try again.`);
        setSubmitting(false);
      });
      checkout.open();
    } catch (err) {
      const message = err.message?.trim().toLowerCase();
      setError(err.status === 403
        ? "Only player accounts can book courts. Sign in with a player account to continue."
        : err.status >= 500 && message === "access denied"
          ? "Razorpay declined the order. Check the merchant account configuration and payment permissions."
          : err.message || "Unable to start checkout. Please try again.");
      setSubmitting(false);
    }
  };

  const startTime = summary.startTime ? formatTime12h(summary.startTime) : "";
  const endTime = summary.endTime ? formatTime12h(summary.endTime) : "";

  return <main className="payment-page">
    <button className="payment-back" type="button" onClick={() => navigate(-1)}>
      <ArrowLeft size={20} aria-hidden="true" /> Back to booking
    </button>
    <section className="payment-shell" aria-labelledby="payment-title">
      <div className="payment-methods">
        <h1 id="payment-title">Payment</h1>
        <p className="payment-payable">Payable now <strong>₹{amount.toFixed(2)}</strong></p>
        {paymentMode === "mock" && <p className="error-message">Mock payment mode — no real money will be collected.</p>}
        <div className="payment-option-list" aria-label="Payment methods available in secure checkout">
          <span>UPI</span>
          <span>Cards</span>
          <span>Wallets</span>
          <span>Netbanking</span>
        </div>
      </div>

      <div className="payment-details">
        <div className="payment-provider-card">
          <div className="payment-secure-heading"><ShieldCheck size={21} aria-hidden="true" /><span>Razorpay Checkout</span></div>
          <h2>Choose a payment method in secure checkout</h2>
          <p className="payment-court-name">{summary.courtName}</p>
          <dl className="payment-booking-details">
            <div><dt>Date</dt><dd>{formatDate(summary.date)}</dd></div>
            <div><dt>Time</dt><dd>{startTime} – {endTime}</dd></div>
            <div><dt>Duration</dt><dd>{summary.durationHours} {summary.durationHours === 1 ? "hour" : "hours"}</dd></div>
            <div><dt>Players</dt><dd>{summary.playerCount}{summary.bookWholeCourt ? " · Whole court" : ""}</dd></div>
          </dl>
          {error && <p className="error-message" role="alert">{error}</p>}
          <button className="payment-submit" type="button" onClick={handlePayment} disabled={submitting}>
            {submitting ? "Processing..." : `Pay ₹${amount.toFixed(2)}`}
          </button>
          <p className="payment-security-note">Razorpay processes your payment details securely. Availability is rechecked before your booking is confirmed.</p>
        </div>
      </div>
    </section>
  </main>;
}
