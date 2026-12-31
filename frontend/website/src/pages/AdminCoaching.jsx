import { useEffect, useState } from "react";
import { apiRequest, getAssetUrl } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";
import { Calendar, CheckSquare, XCircle, Clock, Trash, RefreshCw, Eye } from "lucide-react";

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
  const [schedule, setSchedule] = useState({ courts: [], startTime: "17:00", endTime: "18:00", kidsPrice: 2000, adultPrice: 3000 });
  const [players, setPlayers] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [filters, setFilters] = useState({ type: "all" });
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [courts, setCourts] = useState([]);
  const [selectedCourts, setSelectedCourts] = useState([]);
  const [defaultsApplied, setDefaultsApplied] = useState(false);

  // Load courts and schedule
  useEffect(() => {
    loadCourts();
    loadSchedule();
  }, []);

  const loadCourts = async () => {
    try {
      const data = await apiRequest("/api/courts");
      const active = (data.courts || []).filter(c => c.isActive !== false);
      setCourts(active);
    } catch (e) {
      // ignore
    }
  };

  const loadSchedule = async () => {
    try {
      setError("");
      setFeedback("");
      setBusy(true);
      const scheduleData = await apiRequest("/api/admin/coaching");
      const sched = scheduleData.schedule || { courts: [], startTime: "17:00", endTime: "18:00", kidsPrice: 2000, adultPrice: 3000 };
      setSchedule(sched);
      setExceptions(scheduleData.exceptions || []);
      setPlayers(scheduleData.players || []);
      if (sched.courts && sched.courts.length > 0) {
        const ids = sched.courts.map(c => (typeof c === "object" ? c._id : c));
        setSelectedCourts(ids);
      } else {
        setSelectedCourts([]);
      }
    } catch (requestError) {
      setError(requestError.message);
      setFeedback("");
    } finally {
      setBusy(false);
    }
  };

  const toggleCourt = id => {
    setSelectedCourts(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };

  const handleSaveSchedule = async e => {
    e.preventDefault();
    try {
      if (selectedCourts.length === 0) {
        setError("Select at least one court before saving.");
        setFeedback("");
        return;
      }
      setError("");
      setFeedback("");
      setBusy(true);
      await apiRequest("/api/admin/coaching/schedule", {
        method: "PUT",
        body: JSON.stringify({
          courtIds: selectedCourts,
          startTime: schedule.startTime,
          endTime: schedule.endTime
        })
      });
      setFeedback("Schedule saved successfully.");
      await loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
      setFeedback("");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePricing = async e => {
    e.preventDefault();
    try {
      setError("");
      setFeedback("");
      setBusy(true);
      await apiRequest("/api/admin/coaching/pricing", {
        method: "PUT",
        body: JSON.stringify({
          kidsPrice: schedule.kidsPrice,
          adultPrice: schedule.adultPrice
        })
      });
      setFeedback("Pricing saved successfully.");
      await loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
      setFeedback("");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateException = async e => {
    e.preventDefault();
    if (!e.target.date || !e.target.type) return;
    try {
      setError("");
      setFeedback("");
      setBusy(true);
      await apiRequest("/api/admin/coaching/exceptions", {
        method: "POST",
        body: JSON.stringify({
          date: e.target.date.value,
          type: e.target.type.value,
          startTime: e.target.type.value === "change" ? e.target.startTime.value : undefined,
          endTime: e.target.type.value === "change" ? e.target.endTime.value : undefined,
          courts: [],
          reason: e.target.reason ? e.target.reason.value : undefined
        })
      });
      setFeedback(`${e.target.type.value === "cancel" ? "Coaching cancelled" : "Timing changed"} for ${e.target.date.value}.`);
      await loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
      setFeedback("");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteException = async e => {
    e.preventDefault();
    if (!e.target.id) return;
    try {
      setError("");
      setFeedback("");
      setBusy(true);
      await apiRequest(`/api/admin/coaching/exceptions/${e.target.id}`, {
        method: "DELETE"
      });
      setFeedback("Exception removed.");
      await loadSchedule();
    } catch (requestError) {
      setError(requestError.message);
      setFeedback("");
    } finally {
      setBusy(false);
    }
  };

  const courtName = id => {
    const c = courts.find(x => x._id === id);
    return c ? c.name : id;
  };

  // Default both courts selected once when the backend returned no reserved courts and courts loaded.
  // Applies only before the user has made a manual selection (tracked via defaultsApplied).
  useEffect(() => {
    if (defaultsApplied) return;
    if (selectedCourts.length === 0 && courts.length >= 2 && !(schedule.courts && schedule.courts.length > 0)) {
      setSelectedCourts(courts.slice(0, 2).map(c => c._id));
      setDefaultsApplied(true);
    }
  }, [courts, schedule.courts, defaultsApplied]);

  return (
    <main className="page-container admin-page">
      <span className="eyebrow" style={{ color: "var(--admin-eyebrow)" }}>VENUE CONTROL CENTRE</span>
      <h1 className="page-title">COACHING MANAGEMENT</h1>
      <p className="page-description">Reserve courts and manage coaching schedule.</p>

      {error && <FeedbackMessage type="error">{error}</FeedbackMessage>}
      {feedback && <FeedbackMessage type="success">{feedback}</FeedbackMessage>}

      {/* Section 1: Recurring Coaching Courts & Timings */}
      <section className="admin-section" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "14px", padding: "1.75rem", marginBottom: "1.5rem" }}>
        <h2>Recurring Coaching Courts &amp; Timings</h2>
        <form onSubmit={handleSaveSchedule} className="admin-coaching-form">
          <div className="admin-section-title">
            <span>Reserved Courts</span>
            <span className="admin-section-count" style={{ fontFamily: "var(--font-mono)", color: "var(--admin-counter)" }}>{selectedCourts.length} court{selectedCourts.length !== 1 ? "s" : ""} selected</span>
          </div>

          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
            {courts.map(c => {
              const sel = selectedCourts.includes(c._id);
              return (
                <button
                  type="button"
                  key={c._id}
                  onClick={() => toggleCourt(c._id)}
                  style={{
                    borderRadius: "9999px",
                    padding: "0.5rem 1rem",
                    border: sel ? "1px solid var(--admin-pill-bg-selected)" : "1px solid var(--admin-input-border)",
                    background: sel ? "var(--admin-pill-bg-selected)" : "var(--admin-pill-bg)",
                    color: sel ? "var(--admin-pill-text-selected)" : "var(--admin-pill-text)",
                    fontWeight: sel ? 700 : 500,
                    fontFamily: "var(--font-mono)",
                    cursor: "pointer"
                  }}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <label style={{ flex: 1 }}>Start Time <input type="time" name="startTime" value={schedule.startTime} onChange={e => setSchedule({ ...schedule, startTime: e.target.value })} required style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
            <label style={{ flex: 1 }}>End Time <input type="time" name="endTime" value={schedule.endTime} onChange={e => setSchedule({ ...schedule, endTime: e.target.value })} required style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
          </div>

          <button
            type="submit"
            disabled={busy}
            style={{ width: "100%", marginTop: "16px", borderRadius: "9999px", background: "var(--admin-button-bg)", color: "var(--admin-button-text)", fontFamily: "var(--font-mono)", fontWeight: 700, padding: "0.75rem", border: "none", cursor: "pointer" }}
          >
            {busy ? "Saving..." : "SAVE SCHEDULE"}
          </button>
        </form>
      </section>

      {/* Section: Coaching Program Pricing */}
      <section className="admin-section" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "14px", padding: "1.75rem", marginBottom: "1.5rem" }}>
        <h2>Coaching Program Pricing</h2>
        <form onSubmit={handleSavePricing} className="admin-coaching-form">
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <label style={{ flex: 1, minWidth: "200px" }}>
              Kids Coaching Price (₹)
              <input
                type="number"
                name="kidsPrice"
                value={schedule.kidsPrice}
                onChange={e => setSchedule({ ...schedule, kidsPrice: Number(e.target.value) || 0 })}
                required
                min="0"
                style={{
                  display: "block",
                  width: "100%",
                  marginTop: "0.5rem",
                  background: "var(--admin-input-bg)",
                  color: "var(--admin-input-text)",
                  border: "1px solid var(--admin-input-border)",
                  borderRadius: "10px",
                  padding: "0.65rem 1rem",
                  fontFamily: "var(--font-mono)"
                }}
              />
            </label>
            <label style={{ flex: 1, minWidth: "200px" }}>
              Adults Coaching Price (₹)
              <input
                type="number"
                name="adultPrice"
                value={schedule.adultPrice}
                onChange={e => setSchedule({ ...schedule, adultPrice: Number(e.target.value) || 0 })}
                required
                min="0"
                style={{
                  display: "block",
                  width: "100%",
                  marginTop: "0.5rem",
                  background: "var(--admin-input-bg)",
                  color: "var(--admin-input-text)",
                  border: "1px solid var(--admin-input-border)",
                  borderRadius: "10px",
                  padding: "0.65rem 1rem",
                  fontFamily: "var(--font-mono)"
                }}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            style={{ width: "100%", maxWidth: "300px", marginTop: "16px", borderRadius: "9999px", background: "var(--admin-button-bg)", color: "var(--admin-button-text)", fontFamily: "var(--font-mono)", fontWeight: 700, padding: "0.75rem", border: "none", cursor: "pointer" }}
          >
            {busy ? "Saving..." : "SAVE PRICING"}
          </button>
        </form>
      </section>

      {/* Section 2: Coach Unavailable / Date Override */}
      <section className="admin-section" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "14px", padding: "1.75rem", marginBottom: "1.5rem" }}>
        <h2>Coach Unavailable / Date Override</h2>

        <div className="admin-coaching-form">
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <button type="button" onClick={() => setFilters({ ...filters, type: "cancel" })} style={{ borderRadius: "9999px", padding: "0.5rem 1rem", background: filters.type === "cancel" ? "var(--admin-pill-bg-selected)" : "var(--admin-pill-bg)", color: filters.type === "cancel" ? "var(--admin-pill-text-selected)" : "var(--admin-pill-text)", border: "1px solid var(--admin-input-border)", fontWeight: filters.type === "cancel" ? 700 : 500, fontFamily: "var(--font-mono)", cursor: "pointer" }}>Cancel Coaching for Date</button>
            <button type="button" onClick={() => setFilters({ ...filters, type: "change" })} style={{ borderRadius: "9999px", padding: "0.5rem 1rem", background: filters.type === "change" ? "var(--admin-pill-bg-selected)" : "var(--admin-pill-bg)", color: filters.type === "change" ? "var(--admin-pill-text-selected)" : "var(--admin-pill-text)", border: "1px solid var(--admin-input-border)", fontWeight: filters.type === "change" ? 700 : 500, fontFamily: "var(--font-mono)", cursor: "pointer" }}>Change Timing for Date</button>
          </div>

          <div>
            <label>Date <input type="date" name="date" disabled={busy} style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
          </div>

          {filters.type === "change" && (
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
              <label style={{ flex: 1 }}>New Start Time <input type="time" name="startTime" disabled={busy} style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
              <label style={{ flex: 1 }}>New End Time <input type="time" name="endTime" disabled={busy} style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
            </div>
          )}

          {filters.type === "cancel" && (
            <label>Reason <input type="text" name="reason" placeholder="e.g., Coach unavailable" disabled={busy} style={{ background: "var(--admin-input-bg)", color: "var(--admin-input-text)", border: "1px solid var(--admin-input-border)", borderRadius: "10px", padding: "0.65rem 1rem", fontFamily: "var(--font-mono)" }} /></label>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateException}
            style={{ width: "100%", marginTop: "12px", borderRadius: "9999px", background: "var(--admin-button-bg)", color: "var(--admin-button-text)", fontFamily: "var(--font-mono)", fontWeight: 700, padding: "0.75rem", border: "none", cursor: "pointer" }}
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
                      ? exc.courts.map(c => courtName(c)).join(", ")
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
      <section className="admin-section" style={{ background: "var(--admin-card-bg)", border: "1px solid var(--admin-card-border)", borderRadius: "14px", padding: "1.75rem", marginBottom: "1.5rem" }}>
        <h2>Enrolled Players Roster</h2>

        <div className="admin-coaching-filters" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
          {[
            { key: "all", label: "All Players" },
            { key: "kids", label: `Kids ₹${Number(schedule.kidsPrice || 2000).toLocaleString("en-IN")}` },
            { key: "adults", label: `Adults ₹${Number(schedule.adultPrice || 3000).toLocaleString("en-IN")}` }
          ].map(f => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilters({ ...filters, type: f.key })}
              style={{
                borderRadius: "9999px",
                padding: "0.5rem 1rem",
                background: filters.type === f.key ? "var(--admin-pill-bg-selected)" : "var(--admin-pill-bg)",
                color: filters.type === f.key ? "var(--admin-pill-text-selected)" : "var(--admin-pill-text)",
                border: "1px solid var(--admin-input-border)",
                fontWeight: filters.type === f.key ? 700 : 500,
                fontFamily: "var(--font-mono)",
                cursor: "pointer"
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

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
              {players && players.length > 0 ? (
                players.map(player => {
                  const matchesType = filters.type === "all"
                    || (filters.type === "kids" && /kids?|junior|youth/i.test(player.program || ""))
                    || (filters.type === "adults" && /adult|pro|open/i.test(player.program || ""));
                  if (!matchesType) return null;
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