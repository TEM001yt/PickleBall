import { useEffect, useState, useRef } from "react";
import { apiRequest, getAssetUrl } from "../services/api";

const formatDate = value => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not set";

const formatStatusPill = status => {
  const map = { pending: "Pending", active: "Active", paid: "Paid", cancelled: "Cancelled", expired: "Expired", suspended: "Suspended" };
  return map[status] || status;
};

export default function AdminSubscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [revenue, setRevenue] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("success");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toastTimeoutRef = useRef(null);

  const load = async () => {
    try {
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (status) params.set("status", status);
      const [subscriptionData, planData] = await Promise.all([
        apiRequest(`/api/subscriptions/admin/all?${params}`),
        apiRequest("/api/subscriptions/admin/plans")
      ]);
      setSubscriptions(subscriptionData.subscriptions || []);
      setRevenue(subscriptionData.revenue || 0);
      setPagination(subscriptionData.pagination || { total: 0, pages: 1 });
      setPlans(planData.plans || []);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => { load(); }, [status, page]);

  // Auto-dismiss feedback toast
  useEffect(() => {
    if (feedback) {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = setTimeout(() => {
        setFeedback("");
        setFeedbackType("success");
      }, 3500);
    }
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [feedback]);

  const setMembershipStatus = async (subscription, membershipStatus) => {
    if (!window.confirm(`Set membership status to ${membershipStatus}?`)) return;
    let expiryDate;
    if (membershipStatus === "active") {
      const answer = window.prompt(
        "Membership expiry date (YYYY-MM-DD)",
        subscription.expiryDate
          ? new Date(subscription.expiryDate).toISOString().slice(0, 10)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      );
      if (answer === null) return;
      expiryDate = answer.trim();
    }
    setBusy(true);
    try {
      await apiRequest(`/api/subscriptions/admin/status/${subscription._id}`, {
        method: "PUT",
        body: JSON.stringify({ membershipStatus, ...(expiryDate ? { expiryDate } : {}) })
      });
      setFeedback(`Membership status updated to ${membershipStatus}.`);
      await load();
    } catch (requestError) {
      setFeedback(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const updatePlan = async plan => {
    const price = window.prompt("Membership price (₹)", plan.price);
    if (price === null) return;
    const durationDays = window.prompt("Membership duration (days)", plan.durationDays);
    if (durationDays === null) return;
    const totalHours = window.prompt("Included booking hours", plan.totalHours);
    if (totalHours === null) return;
    setBusy(true);
    try {
      await apiRequest(`/api/subscriptions/admin/update-plan/${plan._id}`, {
        method: "PUT",
        body: JSON.stringify({
          price: Number(price),
          durationDays: Number(durationDays),
          totalHours: Number(totalHours)
        })
      });
      setFeedback(`Club Membership configuration updated.`);
      await load();
    } catch (requestError) {
      setFeedback(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">SUBSCRIPTION MANAGEMENT</h1>
      <p className="page-description">Review memberships, payment states and plan configuration.</p>
      <div className="admin-stats">
        <article><span>Subscription revenue</span><strong>₹{Number(revenue).toLocaleString("en-IN")}</strong></article>
        <article><span>Membership records</span><strong>{pagination.total}</strong></article>
      </div>
      {error && <FeedbackMessage type="error">{error}</FeedbackMessage>}

      {/* Floating feedback toast */}
      {feedback && (
        <div className="feedback-toast">
          {feedback}
        </div>
      )}

      <section className="admin-section">
        <h2>Plan configuration</h2>
        <div className="admin-court-grid admin-plan-grid">
          {plans.filter(p => p.planType === "adult").map(plan => (
            <article className="admin-court" key={plan._id}>
              <h3>Club Membership</h3>
              <p>Price: ₹{Number(plan.price).toLocaleString("en-IN")}</p>
              <p>Duration: {plan.durationDays ? `${plan.durationDays} days` : "Not configured"}</p>
              <p>Included hours: {plan.totalHours || "Not configured"}</p>
              <button className="table-action" type="button" disabled={busy} onClick={() => updatePlan(plan)}>Edit plan</button>
            </article>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <h2>Subscriptions</h2>
        <div className="subscription-admin-filters">
          <div className="status-pills">
            <button className={`status-pill ${status === "" ? "active" : ""}`} onClick={() => { setStatus(""); setPage(1); }}>All</button>
            <button className={`status-pill ${status === "pending" ? "active" : ""}`} onClick={() => { setStatus("pending"); setPage(1); }}>Pending</button>
            <button className={`status-pill ${status === "active" ? "active" : ""}`} onClick={() => { setStatus("active"); setPage(1); }}>Active</button>
            <button className={`status-pill ${status === "expired" ? "active" : ""}`} onClick={() => { setStatus("expired"); setPage(1); }}>Expired</button>
            <button className={`status-pill ${status === "suspended" ? "active" : ""}`} onClick={() => { setStatus("suspended"); setPage(1); }}>Suspended</button>
            <button className={`status-pill ${status === "cancelled" ? "active" : ""}`} onClick={() => { setStatus("cancelled"); setPage(1); }}>Cancelled</button>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Customer</th><th>Plan</th><th>Amount</th><th>Payment</th><th>Membership</th><th>Hours</th><th>Expiry</th><th>Actions</th></tr></thead>
            <tbody>
              {subscriptions.map(subscription => (
                <tr key={subscription._id}>
                  <td>{subscription.userId?.name || "Unknown"}<small>{subscription.userId?.email}</small></td>
                  <td>Club Membership</td>
                  <td>₹{Number(subscription.amount).toLocaleString("en-IN")}</td>
                  <td><span className={`status-badge payment-status ${subscription.paymentStatus?.toLowerCase()}`}>{formatStatusPill(subscription.paymentStatus)}</span></td>
                  <td><span className={`status-badge membership-status ${subscription.membershipStatus?.toLowerCase()}`}>{formatStatusPill(subscription.membershipStatus)}</span></td>
                  <td>{subscription.remainingHours}/{subscription.totalHours}</td>
                  <td>{formatDate(subscription.expiryDate)}</td>
                  <td>
                    <div className="admin-actions">
                      {subscription.membershipStatus === "cancelled" ? (
                        <span className="muted-actions">—</span>
                      ) : (
                        <>
                          {subscription.membershipStatus !== "active" && subscription.membershipStatus !== "suspended" && subscription.paymentStatus === "SUCCESS" && (
                            <button className="pill-button" type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "active")}>Activate</button>
                          )}
                          {subscription.membershipStatus === "suspended" && (
                            <button className="pill-button reactivate-button" type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "active")}>Reactivate</button>
                          )}
                          {subscription.membershipStatus !== "cancelled" && subscription.membershipStatus !== "suspended" && (
                            <button className="pill-button" type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "suspended")}>Suspend</button>
                          )}
                          {subscription.membershipStatus !== "suspended" && (
                            <button className="pill-button" type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "cancelled")}>Cancel</button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="subscription-admin-pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Previous</button>
          <span>Page {page} of {pagination.pages} · {pagination.total} memberships</span>
          <button type="button" disabled={page >= pagination.pages} onClick={() => setPage(value => value + 1)}>Next</button>
        </div>
      </section>
    </main>
  );
}