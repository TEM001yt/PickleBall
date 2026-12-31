import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Crown, ShieldCheck, Upload } from "lucide-react";
import { apiRequest } from "../services/api";
import { getStoredUser } from "../utils/auth";

const loadRazorpay = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () =>
      reject(new Error("Unable to load Razorpay Checkout."));
    document.body.appendChild(script);
  });

export default function SubscriptionCheckout() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const planType = params.get("plan") === "adult" ? "adult" : "student";
  const storedUser = getStoredUser();
  const [form, setForm] = useState({
    name: storedUser?.name || "",
    email: storedUser?.email || "",
    phone: storedUser?.phone || "",
  });
  const [studentId, setStudentId] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!storedUser)
      navigate(
        `/login?redirect=${encodeURIComponent(`/subscription/checkout?plan=${planType}`)}`,
        { replace: true },
      );
  }, [storedUser, navigate, planType]);

  const startCheckout = async (event) => {
    event.preventDefault();
    setError("");
    if (!termsAccepted)
      return setError("Accept the subscription terms to continue.");
    if (planType === "student" && !studentId)
      return setError("Upload a student ID to continue.");
    setSubmitting(true);
    try {
      const body = new FormData();
      body.append("planType", planType);
      body.append("phone", form.phone.replace(/\D/g, ""));
      body.append("termsAccepted", "true");
      if (studentId) body.append("studentId", studentId);
      const order = await apiRequest("/api/subscriptions/checkout", {
        method: "POST",
        body,
      });
      if (order.paymentMode === "mock") {
        await apiRequest("/api/subscriptions/verify-payment", {
          method: "POST",
          body: JSON.stringify({
            subscriptionId: order.subscriptionId,
            razorpayOrderId: order.orderId,
            mock: true,
          }),
        });
        navigate("/my-membership", {
          state: { successMessage: "Subscription payment verified." },
        });
        return;
      }
      await loadRazorpay();
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "The Courtyard",
        description: `${planType === "student" ? "Student" : "Adult"} Membership`,
        order_id: order.orderId,
        prefill: { name: form.name, email: form.email, contact: form.phone },
        theme: { color: "#84cc16" },
        modal: { ondismiss: () => setSubmitting(false) },
        handler: async (payment) => {
          try {
            await apiRequest("/api/subscriptions/verify-payment", {
              method: "POST",
              body: JSON.stringify({
                subscriptionId: order.subscriptionId,
                razorpayOrderId: payment.razorpay_order_id,
                razorpayPaymentId: payment.razorpay_payment_id,
                razorpaySignature: payment.razorpay_signature,
              }),
            });
            navigate("/my-membership", {
              state: { successMessage: "Subscription payment verified." },
            });
          } catch (requestError) {
            setError(requestError.message);
            setSubmitting(false);
          }
        },
      });
      checkout.on("payment.failed", (response) => {
        apiRequest("/api/subscriptions/payment-failed", {
          method: "POST",
          body: JSON.stringify({ subscriptionId: order.subscriptionId }),
        }).catch(() => {});
        setError(response.error?.description || "Subscription payment failed.");
        setSubmitting(false);
      });
      checkout.open();
    } catch (requestError) {
      setError(requestError.message);
      setSubmitting(false);
    }
  };

  return (
    <main className="page-container subscription-checkout-page">
      <style>{`
        .subscription-checkout-page .eyebrow {
          font-family: var(--font-mono) !important;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }
        .subscription-checkout-page .page-title {
          font-family: var(--font-display) !important;
          font-weight: 900 !important;
          font-style: italic !important;
          text-transform: uppercase;
          letter-spacing: -0.02em;
        }
        .subscription-checkout-card label:not(.subscription-terms) {
          font-family: var(--font-mono);
          font-size: 0.78rem;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: rgba(255, 255, 255, 0.75);
          margin-top: 0.85rem;
          display: block;
        }
        [data-theme="light"] .subscription-checkout-card label:not(.subscription-terms) {
          color: rgba(15, 23, 42, 0.8);
        }
        .subscription-checkout-card input:not([type="file"]):not([type="checkbox"]) {
          width: 100%;
          background: #0B1012 !important;
          color: #FFFFFF !important;
          border: 1px solid rgba(255, 255, 255, 0.14) !important;
          border-radius: 10px !important;
          padding: 0.75rem 1rem !important;
          font-family: var(--font-sans) !important;
          font-size: 0.95rem !important;
          margin-top: 0.4rem;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        [data-theme="light"] .subscription-checkout-card input:not([type="file"]):not([type="checkbox"]) {
          background: #F8FAFC !important;
          color: #0F172A !important;
          border-color: rgba(15, 23, 42, 0.18) !important;
        }
        .subscription-checkout-card input:not([type="file"]):not([type="checkbox"]):focus {
          outline: none !important;
          border-color: #D4FF59 !important;
          box-shadow: 0 0 0 3px rgba(212, 255, 89, 0.15) !important;
        }
        [data-theme="light"] .subscription-checkout-card input:not([type="file"]):not([type="checkbox"]):focus {
          border-color: #17752F !important;
          box-shadow: 0 0 0 3px rgba(23, 117, 47, 0.15) !important;
        }
        .subscription-upload {
          margin-top: 0.4rem;
          border: 1px dashed rgba(212, 255, 89, 0.35) !important;
          background: rgba(212, 255, 89, 0.03);
          border-radius: 10px;
          padding: 0.85rem 1rem;
        }
        .subscription-upload input[type="file"]::file-selector-button {
          background: rgba(212, 255, 89, 0.14);
          color: #D4FF59;
          border: 1px solid #D4FF59;
          border-radius: 9999px;
          padding: 0.4rem 1rem;
          margin-right: 0.85rem;
          font-family: var(--font-mono);
          font-size: 0.78rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          cursor: pointer;
          transition: background 0.2s ease, color 0.2s ease;
        }
        .subscription-upload input[type="file"]::file-selector-button:hover {
          background: #D4FF59;
          color: #090D0E;
        }
        [data-theme="light"] .subscription-upload input[type="file"]::file-selector-button {
          background: rgba(23, 117, 47, 0.1);
          color: #17752F;
          border-color: #17752F;
        }
        [data-theme="light"] .subscription-upload input[type="file"]::file-selector-button:hover {
          background: #17752F;
          color: #FFFFFF;
        }
        .subscription-terms {
          margin-top: 1rem;
          display: flex;
          align-items: center;
          gap: 0.6rem;
          cursor: pointer;
        }
        .subscription-terms input[type="checkbox"] {
          accent-color: #D4FF59;
          width: 16px;
          height: 16px;
        }
        .subscription-checkout-card .auth-button {
          width: 100%;
          margin-top: 1.25rem;
          background: #D4FF59 !important;
          color: #090D0E !important;
          border: none !important;
          border-radius: 9999px !important;
          padding: 0.9rem 1.5rem !important;
          font-family: var(--font-mono) !important;
          font-size: 0.88rem !important;
          font-weight: 700 !important;
          letter-spacing: 0.08em !important;
          text-transform: uppercase !important;
          cursor: pointer;
          transition: transform 0.2s ease, filter 0.2s ease, box-shadow 0.2s ease;
        }
        .subscription-checkout-card .auth-button:hover:not(:disabled) {
          filter: brightness(1.06);
          transform: translateY(-2px);
          box-shadow: 0 8px 24px rgba(212, 255, 89, 0.25);
        }
        .subscription-checkout-card .auth-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
      <span className="eyebrow">MEMBERSHIP CHECKOUT</span>
      <h1 className="page-title">
        {planType === "student" ? "STUDENT" : "ADULT"} MEMBERSHIP
      </h1>
      <form className="subscription-checkout-card" onSubmit={startCheckout}>
        <div className="subscription-checkout-heading">
          <Crown size={24} />
          <span>Account and verification details</span>
        </div>
        <p className="booking-note">
          Demo activation is enabled. No Razorpay window or charge will be used.
        </p>
        <label htmlFor="subscription-name">Full name</label>
        <input
          id="subscription-name"
          value={form.name}
          onChange={(event) =>
            setForm((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
        <label htmlFor="subscription-email">Email</label>
        <input
          id="subscription-email"
          type="email"
          value={form.email}
          onChange={(event) =>
            setForm((current) => ({ ...current, email: event.target.value }))
          }
          required
        />
        <label htmlFor="subscription-phone">Phone number</label>
        <input
          id="subscription-phone"
          inputMode="numeric"
          value={form.phone}
          onChange={(event) =>
            setForm((current) => ({
              ...current,
              phone: event.target.value.replace(/\D/g, "").slice(0, 10),
            }))
          }
          required
        />
        {planType === "student" && (
          <>
            <label htmlFor="student-id">Student ID document</label>
            <div className="subscription-upload">
              <Upload size={20} />
              <input
                id="student-id"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(event) =>
                  setStudentId(event.target.files?.[0] || null)
                }
                required
              />
            </div>
            <p className="booking-note">
              Demo mode verifies the student ID, approves payment, and activates
              the membership immediately.
            </p>
          </>
        )}
        <label className="subscription-terms">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(event) => setTermsAccepted(event.target.checked)}
          />
          <span>
            <ShieldCheck size={16} /> I accept the subscription terms and
            conditions.
          </span>
        </label>
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        <button className="auth-button" type="submit" disabled={submitting}>
          {submitting
            ? "Activating..."
            : planType === "adult"
              ? "Continue and activate membership"
              : "Submit student membership"}
        </button>
      </form>
    </main>
  );
}
