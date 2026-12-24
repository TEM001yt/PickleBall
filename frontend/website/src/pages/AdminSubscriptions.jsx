import { useEffect, useState } from "react";
import { apiRequest, getAssetUrl } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";

const formatDate = value => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not set";

export default function AdminSubscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [planType, setPlanType] = useState("");
  const [status, setStatus] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [revenue, setRevenue] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setError("");
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (planType) params.set("planType", planType);
      if (status) params.set("status", status);
      if (verificationStatus) params.set("verificationStatus", verificationStatus);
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

  useEffect(() => { load(); }, [planType, status, verificationStatus, page]);

  const verify = async (subscription, verification) => {
    if (!window.confirm(`${verification === "approved" ? "Approve" : "Reject"} this student verification?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/subscriptions/admin/verify/${subscription._id}`, {
        method: "PUT",
        body: JSON.stringify({ verificationStatus: verification })
      });
      setFeedback(`Student verification ${verification}.`);
      await load();
    } catch (requestError) {
      setFeedback(requestError.message);
    } finally {
      setBusy(false);
    }
  };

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
      setFeedback(`${plan.name} configuration updated.`);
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
      <p className="page-description">Review memberships, student IDs, payment states and plan configuration.</p>
      <div className="admin-stats">
        <article><span>Subscription revenue</span><strong>₹{Number(revenue).toLocaleString("en-IN")}</strong></article>
        <article><span>Membership records</span><strong>{pagination.total}</strong></article>
      </div>
      {error && <FeedbackMessage type="error">{error}</FeedbackMessage>}
      {feedback && <FeedbackMessage>{feedback}</FeedbackMessage>}

      <section className="admin-section">
        <h2>Plan configuration</h2>
        <div className="admin-court-grid">
          {plans.map(plan => (
            <article className="admin-court" key={plan._id}>
              <h3>{plan.name}</h3>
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
          <select value={planType} onChange={event => { setPlanType(event.target.value); setPage(1); }}>
            <option value="">All plans</option><option value="student">Student</option><option value="adult">Adult</option>
          </select>
          <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All statuses</option><option>pending</option><option>active</option><option>expired</option><option>suspended</option><option>cancelled</option>
          </select>
          <select value={verificationStatus} onChange={event => { setVerificationStatus(event.target.value); setPage(1); }}>
            <option value="">All verification states</option><option>pending</option><option>approved</option><option>rejected</option><option>not_required</option>
          </select>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Customer</th><th>Plan</th><th>Amount</th><th>Verification</th><th>Payment</th><th>Membership</th><th>Hours</th><th>Expiry</th><th>Actions</th></tr></thead>
            <tbody>
              {subscriptions.map(subscription => (
                <tr key={subscription._id}>
                  <td>{subscription.userId?.name || "Unknown"}<small>{subscription.userId?.email}</small></td>
                  <td>{subscription.planType}</td>
                  <td>₹{Number(subscription.amount).toLocaleString("en-IN")}</td>
                  <td>{subscription.verificationStatus}{subscription.studentIdDocument && <><br /><a className="phone-link" href={getAssetUrl(subscription.studentIdDocument)} target="_blank" rel="noreferrer">View student ID</a></>}</td>
                  <td>{subscription.paymentStatus}</td>
                  <td>{subscription.membershipStatus}</td>
                  <td>{subscription.remainingHours}/{subscription.totalHours}</td>
                  <td>{formatDate(subscription.expiryDate)}</td>
                  <td>
                    <div className="admin-actions">
                      {subscription.planType === "student" && subscription.verificationStatus === "pending" && (
                        <>
                          <button type="button" disabled={busy} onClick={() => verify(subscription, "approved")}>Approve</button>
                          <button type="button" disabled={busy} onClick={() => verify(subscription, "rejected")}>Reject</button>
                        </>
                      )}
                      {subscription.membershipStatus !== "active" && subscription.paymentStatus === "SUCCESS" && subscription.verificationStatus !== "pending" && (
                        <button type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "active")}>Activate</button>
                      )}
                      {subscription.membershipStatus !== "suspended" && <button type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "suspended")}>Suspend</button>}
                      {subscription.membershipStatus !== "cancelled" && <button type="button" disabled={busy} onClick={() => setMembershipStatus(subscription, "cancelled")}>Cancel</button>}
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
