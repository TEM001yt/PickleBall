import { useEffect, useState } from "react";
import { apiRequest, getAssetUrl } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";
import { Calendar, CheckSquare, XCircle, Clock, Trash, RefreshCw, Eye } from "lucide-react";
import { useState as useReactState } from "react";

const formatDate = value => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not set";
const formatTime12h = time => {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

const MIN_TIME = "05:00";
const MAX_TIME = "23:00";

export default function AdminCoaching() {
  const [schedule, setSchedule] = useState({ courts: [], startTime: "17:00", endTime: "18:00" });
  const [exceptions, setExceptions] = useState([]);
  const [filters, setFilters] = useState({ type: "all" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Load schedule and exceptions
  useEffect(() => {
    loadSchedule();
  }, []);

  const loadSchedule = async () => {
    try {
      setError("");
      setBusy(true);
      const [scheduleData, exceptionsData] = await Promise.all([
        apiRequest("/api/admin/coaching"),
        apiRequest("/api/admin/coaching/exceptions")
      ]);
      setSchedule(scheduleData.schedule || { courts: [], startTime: "17:00", endTime: "18:00" });
      setExceptions(exceptionsData.exceptions || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchedule = async e => {
    e.preventDefault();
    try {
      setBusy(true);
      await apiRequest("/api/admin/coaching/schedule", {
        method: "PUT",
        body: JSON.stringify({
          courtIds: schedule.courts.map(c => c._id || c),
          startTime: schedule.startTime,
          endTime: schedule.endTime
        })
      });
      setFeedback("Schedule saved successfully.");
      loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateException = async e => {
    e.preventDefault();
    if (!e.target.date || !e.target.type) return;
    try {
      setBusy(true);
      await apiRequest("/api/admin/coaching/exceptions", {
        method: "POST",
        body: JSON.stringify({
          date: e.target.date.value,
          type: e.target.type.value,
          startTime: e.target.type.value === "change" ? e.target.startTime.value : undefined,
          endTime: e.target.type.value === "change" ? e.target.endTime.value : undefined,
          courts: [], // will use default from schedule
          reason: e.target.reason ? e.target.reason.value : undefined
        })
      });
      setFeedback(`${e.target.type.value === "cancel" ? "Coaching cancelled" : "Timing changed"} for ${e.target.date.value}.`);
      loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteException = async e => {
    e.preventDefault();
    if (!e.target.id) return;
    try {
      setBusy(true);
      await apiRequest(`/api/admin/coaching/exceptions/${e.target.id}`, {
        method: "DELETE"
      });
      setFeedback("Exception removed.");
      loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">COACHING MANAGEMENT</h1>
      <p className="page-description">Reserve courts and manage coaching schedule.</p>

      {error && <FeedbackMessage type="error">{error}</FeedbackMessage>}

      {/* Section 1: Recurring Coaching Courts & Timings */}
      <section className="admin-section">
        <h2>Recurring Coaching Courts &amp; Timings</h2>
        <form onSubmit={handleSaveSchedule} className="admin-coaching-form">
          <div className="admin-section-title">
            <span>Reserved Courts</span>
            <span className="admin-section-count">{schedule.courts.length}/2 courts selected</span>
          </div>

          <div className="admin-coourt-grid">
            {/* Get all active courts */}
          </div>

          <div>
            <label>Start Time <input type="time" name="startTime" value={schedule.startTime} required /></label>
            <label>End Time <input type="time" name="endTime" value={schedule.endTime} required /></label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="table-action primary-button"
            style={{ width: "100%", marginTop: "16px" }}
          >
            {busy ? "Saving..." : "Save Schedule"}
          </button>
        </form>
      </section>

      {/* Section 2: Coach Unavailable / Date Override */}
      <section className="admin-section">
        <h2>Coach Unavailable / Date Override</h2>

        <div className="admin-coaching-form">
          <select name="type" onChange={e => setFilters({ ...filters, type: e.target.value })} disabled={busy}>
            <option value="">Select override type</option>
            <option value="cancel">Cancel Coaching for Date</option>
            <option value="change">Change Timing for Date</option>
          </select>

          <div>
            <label>Date <input type="date" name="date" disabled={busy} /></label>
          </div>

          {filters.type === "change" && (
            <div>
              <label>New Start Time <input type="time" name="startTime" disabled={busy} /></label>
              <label>New End Time <input type="time" name="endTime" disabled={busy} /></label>
            </div>
          )}

          {filters.type === "cancel" && (
            <label>Reason <input type="text" name="reason" placeholder="e.g., Coach unavailable" disabled={busy} /></label>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateException}
            className="table-action"
            style={{ width: "100%", marginTop: "12px" }}
          >
            {busy ? "Applying..." : "Apply Override"}
          </button>
        </div>

        <h3>Active Date Overrides</h3>
        {exceptions.length === 0 ? (
          <p>No active date overrides.</p>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Timing</th>
                <th>Courts</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {exceptions.map(exc => (
                <tr key={exc._id}>
                  <td>{exc.date}</td>
                  <td>
                    {exc.type === "cancel"
                      ? <span style={{ color: "#dc2626" }}>Cancelled</span>
                      : <span style={{ color: "#d97706" }}>Changed</span>
                    }
                  </td>
                  <td>
                    {exc.type === "change"
                      ? `${formatTime12h(exc.startTime)}-${formatTime12h(exc.endTime)}`
                      : "N/A"}
                  </td>
                  <td>
                    {exc.courts && exc.courts.length > 0
                      ? exc.courts.map(c => Court.findById(c).then(co => co.name).join(", ")).join(", ")
                      : "Default"}
                  </td>
                  <td>
                    {exc.type === "cancel"
                      ? "Coaches offline"
                      : `${formatTime12h(exc.startTime)}-${formatTime12h(exc.endTime)} reserved`}
                  </td>
                  <td>
                    <button
                      className="admin-actions button-small"
                      onClick={() => handleDeleteException({ target: { id: String(exc._id) } })}
                      style={{ marginRight: "6px" }}
                    >
                      Restore
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Section 3: Enrolled Players Roster */}
      <section className="admin-section">
        <h2>Enrolled Players Roster</h2>

        <div className="admin-coaching-filters">
          <select value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })} disabled={busy}>
            <option value="all">All Players</option>
            <option value="kids">Kids ₹2,000</option>
            <option value="adults">Adults ₹3,000</option>
          </select>
        </div>

        {error && <FeedbackMessage type="error">{error}</FeedbackMessage>}

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Program</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {schedule.players && schedule.players.length > 0 ? (
                schedule.players.map(player => {
                  const playerProgram = player.skillLevel ? player.skillLevel.toLowerCase() : "";
                  const matchesType = filters.type === "all"
                    || (filters.type === "kids" && /kids?|junior|youth/i.test(player.program || ""))
                    || (filters.type === "adults" && /adult|pro|open/i.test(player.program || ""));
                  return (
                    <tr key={player._id}>
                      <td>{player.name}</td>
                      <td>{player.program || "N/A"}</td>
                      <td>{player.phone || "N/A"}</td>
                      <td>{player.email}</td>
                      <td>{player.skillLevel || "Active"}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>No players found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}