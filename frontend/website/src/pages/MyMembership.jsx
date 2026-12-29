import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  Crown,
  CreditCard,
  RotateCcw,
} from "lucide-react";
import { apiRequest } from "../services/api";

// Helper: map raw database values to human-readable labels
const formatStatus = (value) => {
  const map = {
    not_required: "Not Required",
    pending: "Pending",
    active: "Active",
    expired: "Expired",
    paid: "Paid",
    verified: "Verified",
    rejected: "Rejected",
    student: "Student Plan",
    adult: "Adult Plan",
  };
  return map[value] || value;
};

// Color mapping for status pills (dark mode)
const statusColor = (value) => {
  const light = value === "Pending";
  const base = {
    Active: { bg: "rgba(212,255,89,0.14)", fg: "#D4FF59" },
    Paid: { bg: "rgba(212,255,89,0.14)", fg: "#D4FF59" },
    Verified: { bg: "rgba(212,255,89,0.14)", fg: "#D4FF59" },
    "Not Required": { bg: "rgba(212,255,89,0.14)", fg: "#D4FF59" },
    Pending: { bg: "rgba(251,191,36,0.14)", fg: "#FBBF24" },
    Expired: { bg: "rgba(248,113,113,0.14)", fg: "#F87171" },
    Rejected: { bg: "rgba(248,113,113,0.14)", fg: "#F87171" },
    Failed: { bg: "rgba(248,113,113,0.14)", fg: "#F87171" },
  };
  return base[value] || { bg: "rgba(100,100,100,0.14)", fg: "#646464" };
};

export default function MyMembership() {
  const location = useLocation();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [history, setHistory] = useState([]);
  const [usedHours, setUsedHours] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiRequest("/api/subscriptions/my-subscription"),
      apiRequest("/api/subscriptions/my-history"),
    ])
      .then(([currentData, historyData]) => {
        setSubscription(currentData.subscription);
        setUsedHours(currentData.usedHours || 0);
        setHistory(historyData.subscriptions || []);
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const expiryDays = subscription?.expiryDate
    ? Math.ceil(
        (new Date(subscription.expiryDate).getTime() - Date.now()) / 86400000,
      )
    : null;

  return (
    <main className="page-container membership-page">
      <span className="eyebrow">PLAYER MEMBERSHIP</span>
      <h1 className="page-title">MY MEMBERSHIP</h1>
      {location.state?.successMessage && (
        <p className="subscription-success">{location.state.successMessage}</p>
      )}
      {error && <p className="error-message">{error}</p>}

      {subscription ? (
        <section className="membership-current-card">
          <div className="membership-current-heading">
            <div className="subscription-plan-icon">
              <Crown size={26} />
            </div>
            <div>
              <span
                className={`membership-status ${subscription.membershipStatus}`}
              >
                {formatStatus(subscription.membershipStatus)}
              </span>
              <h2>
                {subscription.planType === "student"
                  ? "Student Membership"
                  : "Adult Membership"}
              </h2>
            </div>
          </div>
          {expiryDays !== null && expiryDays >= 0 && expiryDays <= 7 && (
            <p className="subscription-expiry-notice">
              Your membership expires in {expiryDays} day(s). Renew soon to keep
              membership booking access.
            </p>
          )}
          <div className="membership-stat-grid">
            <article>
              <CreditCard size={20} />
              <span>Subscription price</span>
              <strong>
                ₹{Number(subscription.amount || 0).toLocaleString("en-IN")}
              </strong>
            </article>
            <article>
              <CalendarDays size={20} />
              <span>Valid until</span>
              <strong>{formatDate(subscription.expiryDate)}</strong>
            </article>
            <article>
              <Clock3 size={20} />
              <span>Remaining hours</span>
              <strong>{subscription.remainingHours}</strong>
            </article>
            <article>
              <Clock3 size={20} />
              <span>Used hours</span>
              <strong>{usedHours}</strong>
            </article>
          </div>

          {/* Court Hours Progress Bar */}
          <div
            style={{
              margin: "1.25rem 0 0.5rem",
              padding: "1rem 1.15rem",
              background: "rgba(255, 255, 255, 0.03)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: "var(--font-mono)",
                fontSize: "0.78rem",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                marginBottom: "0.6rem",
              }}
            >
              <span style={{ opacity: 0.75 }}>Court Hours Balance</span>
              <strong style={{ color: "#D4FF59" }}>
                {subscription.remainingHours} / {subscription.totalHours} HRS
                LEFT
              </strong>
            </div>
            <div
              style={{
                width: "100%",
                height: "8px",
                background: "rgba(255, 255, 255, 0.12)",
                borderRadius: "9999px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${subscription.totalHours > 0 ? Math.min(100, (subscription.remainingHours / subscription.totalHours) * 100) : 0}%`,
                  height: "100%",
                  background: "#D4FF59",
                  borderRadius: "9999px",
                  transition: "width 0.4s ease",
                }}
              />
            </div>
          </div>

          <dl className="membership-details">
            <div>
              <dt>Start date</dt>
              <dd>{formatDate(subscription.startDate)}</dd>
            </div>
            <div>
              <dt>Total booking hours</dt>
              <dd>{subscription.totalHours}</dd>
            </div>
            <div>
              <dt>Payment status</dt>
              <dd>
                <span className="status-pill">
                  {formatStatus(subscription.paymentStatus)}
                </span>
              </dd>
            </div>
            <div>
              <dt>Verification status</dt>
              <dd>
                <span className="status-pill">
                  {formatStatus(subscription.verificationStatus)}
                </span>
              </dd>
            </div>
          </dl>
          <button
            type="button"
            className="membership-renew-btn"
            style={{
              marginTop: "1.35rem",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              border: "1.5px solid #D4FF59",
              background: "rgba(212, 255, 89, 0.08)",
              color: "#D4FF59",
              borderRadius: "9999px",
              padding: "0.7rem 1.45rem",
              fontFamily: "var(--font-mono)",
              fontSize: "0.8rem",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
            onClick={() =>
              navigate(`/subscription/checkout?plan=${subscription.planType}`)
            }
          >
            <RotateCcw size={17} /> Renew membership
          </button>
        </section>
      ) : (
        <section className="membership-empty">
          <Crown size={34} />
          <h2>No membership yet</h2>
          <p>Choose a membership plan to receive included booking hours.</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => navigate("/subscription")}
          >
            View memberships
          </button>
        </section>
      )}

      <section className="subscription-history">
        <h2>Membership and payment history</h2>
        {history.length === 0 ? (
          <p>No previous memberships.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Plan</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Created</th>
                  <th>Expiry</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item._id}>
                    <td>{formatStatus(item.planType)}</td>
                    <td>₹{Number(item.amount).toLocaleString("en-IN")}</td>
                    <td>
                      <span className="status-pill">
                        {formatStatus(item.membershipStatus)}
                      </span>
                    </td>
                    <td>
                      <span className="status-pill">
                        {formatStatus(item.paymentStatus)}
                      </span>
                    </td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{formatDate(item.expiryDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

// Format date value to locale string
const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Not set";
