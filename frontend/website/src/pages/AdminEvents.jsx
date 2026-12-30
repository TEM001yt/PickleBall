import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";
import "../styles/TournamentBracket.css";
import { getAssetUrl } from "../services/api";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const blankCategory = key => ({ key, name: "", genderDivision: "", format: "" });
const emptyEvent = {
  title: "",
  startDate: "",
  endDate: "",
  startTime: "09:00",
  endTime: "10:00",
  details: "",
  maxEntries: 16
};
const emptyEntry = { playerName: "", partnerName: "", categoryKey: "", phone: "", partnerPhone: "" };
const entryName = entry => entry ? [entry.playerName, entry.partnerName].filter(Boolean).join(" & ") : "Waiting for winner";
const divisionLabel = { male: "Men", female: "Women", mixed: "Mixed", open: "Open" };
const categoryFormat = category => category.genderDivision === "mixed" ? "duo" : category.format;
const formatLabel = { solo: "Singles", duo: "Doubles" };
const categoryLabel = category => `${category.name} (${divisionLabel[category.genderDivision]} · ${formatLabel[categoryFormat(category)]})`;
const eventDateLabel = event => event.startDate === event.endDate
  ? event.startDate
  : `${event.startDate} – ${event.endDate}`;
const matchEntryName = (entry, match) => entry
  ? entryName(entry)
  : match.isBye ? "Bye" : match.roundNumber === 1 ? "" : "Waiting for winner";

// Scores are stored as one string ("11-6", or "11-8, 11-6" for multi-game).
// Display splits them per side: the top team gets the first number of each
// game on its own row, the bottom team gets the second.
const splitMatchScore = score => {
  const games = String(score || "")
    .split(",")
    .map(game => game.split("-").map(part => part.trim()))
    .filter(parts => parts.length === 2 && parts.every(part => /^\d+$/.test(part)));
  return games.length ? games : null;
};
const sideScore = (games, isTop) => games ? games.map(game => game[isTop ? 0 : 1]).join(", ") : "";

const roundLabel = (round, total) => {
  if (round === total) return "Final";
  if (round === total - 1) return "Semi-finals";
  if (round === total - 2) return "Quarter-finals";
  return `Round of ${2 ** (total - round + 1)}`;
}

function CategoryEditor({ categories, onChange }) {
  const updateCategory = (index, field, value) => {
    onChange(categories.map((category, itemIndex) =>
      itemIndex === index
        ? {
          ...category,
          [field]: value,
          ...(field === "genderDivision" && value === "mixed" ? { format: "duo" } : {})
        }
        : category
    ));
  };
  const addCategory = () => {
    let index = categories.length + 1;
    let key = `custom-${index}`;
    while (categories.some(category => category.key === key)) {
      index += 1;
      key = `custom-${index}`;
    }
    onChange([...categories, blankCategory(key)]);
  };

  return (
    <div className="category-editor admin-form-wide">
      {categories.map((category, index) => (
        <div className="category-editor-row" key={category.key}>
          <label>Category name
            <input className="booking-input" placeholder="Enter the category name" value={category.name} onChange={event => updateCategory(index, "name", event.target.value)} required />
          </label>
          <label>Division
            <select className="booking-input" value={category.genderDivision} onChange={event => updateCategory(index, "genderDivision", event.target.value)} required>
              <option value="" disabled>Select the division</option>
              <option value="male">Men</option>
              <option value="female">Women</option>
              <option value="mixed">Mixed</option>
              <option value="open">Open / label only</option>
            </select>
          </label>
          {category.genderDivision === "mixed" ? (
            <label>Format<input className="booking-input" value="Doubles" readOnly /></label>
          ) : (
            <label>Format
              <select className="booking-input" value={category.format} onChange={event => updateCategory(index, "format", event.target.value)} required>
                <option value="" disabled>Select format</option>
                <option value="solo">Singles</option>
                <option value="duo">Doubles</option>
              </select>
            </label>
          )}
          <button type="button" className="table-action" onClick={() => onChange(categories.filter((_, itemIndex) => itemIndex !== index))}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="table-action" onClick={addCategory}>Add category</button>
      <small>Age and student categories are labels only; eligibility is not verified.</small>
    </div>
  );
}

export default function AdminEvents({ scheduledOnly = false }) {
  const [events, setEvents] = useState([]);
  const [eventDetails, setEventDetails] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const [managedCategories, setManagedCategories] = useState([]);
  const [entryForm, setEntryForm] = useState(emptyEntry);
  const playerNameInputRef = useRef(null);
  const [editingEntryId, setEditingEntryId] = useState("");
  const [eventsError, setEventsError] = useState("");
  const [detailsError, setDetailsError] = useState("");
  const [deleteEventError, setDeleteEventError] = useState({});
  const [createEventError, setCreateEventError] = useState("");
  const [participantError, setParticipantError] = useState("");
  const [participantSuccess, setParticipantSuccess] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categorySuccess, setCategorySuccess] = useState("");
  const [bracketError, setBracketError] = useState("");
  const [bracketSuccess, setBracketSuccess] = useState("");
  const [createEventSuccess, setCreateEventSuccess] = useState("");
  const [scheduledSuccess, setScheduledSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [scoreEntryMatch, setScoreEntryMatch] = useState(null);
  const [topScore, setTopScore] = useState("");
  const [bottomScore, setBottomScore] = useState("");
  const [eventImage, setEventImage] = useState(null);
  const [eventImagePreview, setEventImagePreview] = useState("");
  const [eventSponsors, setEventSponsors] = useState([]);

  const loadEvents = async () => {
    try {
      const data = await apiRequest("/api/events/manage");
      setEvents(data.events || []);
      setEventsError("");
    } catch (requestError) {
      setEventsError(requestError.response?.data?.message || requestError.message);
    }
  };

  const loadEventDetails = async eventId => {
    try {
      const data = await apiRequest(`/api/events/${eventId}/manage`);
      setEventDetails(data.event);
      setManagedCategories(data.event.categories || []);
      setEntryForm(current => ({
        ...current,
        categoryKey: data.event.categories?.some(category => category.key === current.categoryKey)
          ? current.categoryKey
          : data.event.categories?.[0]?.key || ""
      }));
      setDetailsError("");
    } catch (requestError) {
      setDetailsError(requestError.response?.data?.message || requestError.message);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (!eventImage) {
      setEventImagePreview("");
      return undefined;
    }
    const preview = URL.createObjectURL(eventImage);
    setEventImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [eventImage]);

  const updateEventSponsor = (index, field, value) => {
    setEventSponsors(current => current.map((sponsor, sponsorIndex) =>
      sponsorIndex === index ? { ...sponsor, [field]: value } : sponsor
    ));
  };

  const addEvent = async event => {
    event.preventDefault();
    setBusy(true);
    setCreateEventError("");
    setCreateEventSuccess("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, String(value)));
      body.append("sponsors", JSON.stringify(eventSponsors));
      if (eventImage) body.append("image", eventImage);
      const data = await apiRequest("/api/events", { method: "POST", body });
      setCreateEventSuccess(data.message);
      setForm({ ...emptyEvent });
      setEventImage(null);
      setEventImagePreview("");
      setEventSponsors([]);
      localStorage.setItem("availabilityUpdated", String(Date.now()));
      await loadEvents();
    } catch (requestError) {
      setCreateEventError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const addParticipant = async event => {
    event.preventDefault();
    if (!eventDetails) return;
    const category = eventDetails.categories.find(item => item.key === entryForm.categoryKey);
    if (!category) {
      setParticipantError("Select a valid category.");
      return;
    }
    if (eventDetails.bracketCreatedAt) {
      const change = editingEntryId ? "Editing this participant" : "Adding this participant";
      if (!window.confirm(`${change} will clear the current bracket and all selected winners. You can generate a new bracket afterward. Continue?`)) return;
    }
    setBusy(true);
    setParticipantError("");
    setParticipantSuccess("");
    try {
      const endpoint = editingEntryId
        ? `/api/events/${eventDetails._id}/entries/${editingEntryId}`
        : `/api/events/${eventDetails._id}/entries`;
      const data = await apiRequest(endpoint, {
        method: editingEntryId ? "PATCH" : "POST",
        body: JSON.stringify({
          ...entryForm,
          phone: entryForm.phone,
          partnerPhone: categoryFormat(category) === "duo" ? entryForm.partnerPhone : "",
          partnerName: categoryFormat(category) === "duo" ? entryForm.partnerName : ""
        })
      });
      setParticipantSuccess(data.message);
      // Clear names only — keep the selected category so the admin can add
      // the next participant to the same category without re-selecting it.
      setEntryForm(current => ({ ...emptyEntry, categoryKey: current.categoryKey }));
      playerNameInputRef.current?.focus();
      setEditingEntryId("");
      await Promise.all([loadEventDetails(eventDetails._id), loadEvents()]);
    } catch (requestError) {
      setParticipantError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const editParticipant = entry => {
    setEditingEntryId(entry._id);
    setEntryForm({
      playerName: entry.playerName,
      partnerName: entry.partnerName || "",
      categoryKey: entry.categoryKey,
      phone: entry.phone || "",
      partnerPhone: entry.partnerPhone || ""
    });
  };

  const cancelParticipantEdit = () => {
    setEditingEntryId("");
    setEntryForm({ ...emptyEntry, categoryKey: eventDetails?.categories?.[0]?.key || "" });
  };

  const saveCategories = async () => {
    if (!eventDetails) return;
    if (eventDetails.bracketCreatedAt && !window.confirm("Changing categories will clear the current bracket and selected winners. Continue?")) return;
    setBusy(true);
    setCategoryError("");
    setCategorySuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/categories`, {
        method: "PATCH",
        body: JSON.stringify({ categories: managedCategories })
      });
      setEventDetails(data.event);
      setManagedCategories(data.event.categories || []);
      setEntryForm(current => ({
        ...current,
        categoryKey: data.event.categories?.some(category => category.key === current.categoryKey)
          ? current.categoryKey
          : data.event.categories?.[0]?.key || ""
      }));
      setCategorySuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setCategoryError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const removeParticipant = async entry => {
    if (!eventDetails) return;
    const bracketWarning = eventDetails.bracketCreatedAt
      ? " This will also clear the current bracket and all selected winners."
      : "";
    if (!window.confirm(`Delete ${entryName(entry)} from this event?${bracketWarning}`)) return;
    setBusy(true);
    setParticipantError("");
    setParticipantSuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/entries/${entry._id}`, { method: "DELETE" });
      setParticipantSuccess(data.message);
      cancelParticipantEdit();
      await Promise.all([loadEventDetails(eventDetails._id), loadEvents()]);
    } catch (requestError) {
      setParticipantError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const generateBracket = async () => {
    if (!eventDetails) return;
    setBusy(true);
    setBracketError("");
    setBracketSuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/bracket`, { method: "POST" });
      setEventDetails(data.event);
      setBracketSuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setBracketError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const randomizeBracket = async () => {
    if (!eventDetails) return;
    setBusy(true);
    setBracketError("");
    setBracketSuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/randomize-bracket`, { method: "POST" });
      setEventDetails(data.event);
      setBracketSuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setBracketError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const setWinner = async (match, winnerId, score = "") => {
    if (!eventDetails) return;
    setBusy(true);
    setBracketError("");
    setBracketSuccess("");
    try {
      const data = await apiRequest(`/api/events/matches/${match._id}/winner`, {
        method: "PATCH",
        body: JSON.stringify({ winnerId, score })
      });
      setEventDetails(data.event);
      setBracketSuccess(data.message);
      setScoreEntryMatch(null);
      setTopScore("");
      setBottomScore("");
    } catch (requestError) {
      setBracketError(requestError.response?.data?.message || requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const openScoreEntry = match => {
    const games = splitMatchScore(match.score) || [];
    setScoreEntryMatch(match);
    setTopScore(games[0]?.[0] || "");
    setBottomScore(games[0]?.[1] || "");
  };

  const saveScoreEntry = async () => {
    const match = scoreEntryMatch;
    if (!match) return;
    const top = topScore.trim();
    const bottom = bottomScore.trim();
    if (top === "" || bottom === "") {
      setBracketError("Enter scores for both players.");
      return;
    }
    const topNum = Number(top);
    const bottomNum = Number(bottom);
    if (!Number.isInteger(topNum) || !Number.isInteger(bottomNum) || topNum < 0 || topNum > 99 || bottomNum < 0 || bottomNum > 99) {
      setBracketError("Scores must be whole numbers between 0 and 99.");
      return;
    }
    if (topNum === bottomNum) {
      setBracketError("Scores cannot be tied.");
      return;
    }
    const winnerId = topNum > bottomNum ? match.player1._id : match.player2._id;
    await setWinner(match, winnerId, `${topNum}-${bottomNum}`);
  };

  const deleteEvent = async item => {
    if (!window.confirm("Remove this event, its participants, and its bracket?")) return;
    setBusy(true);
    setDeleteEventError(current => ({ ...current, [item._id]: "" }));
    setScheduledSuccess("");
    try {
      const data = await apiRequest(`/api/events/${item._id}`, { method: "DELETE" });
      if (eventDetails?._id === item._id) setEventDetails(null);
      setScheduledSuccess(data.message);
      localStorage.setItem("availabilityUpdated", String(Date.now()));
      await loadEvents();
    } catch (requestError) {
      setDeleteEventError(current => ({
        ...current,
        [item._id]: requestError.response?.data?.message || requestError.message
      }));
    } finally {
      setBusy(false);
    }
  };

  const matches = eventDetails?.matches || [];
  const categories = eventDetails?.categories || [];
  const brackets = categories.map(category => {
    const categoryMatches = matches.filter(match => match.division === category.key);
    const totalRounds = Math.max(0, ...categoryMatches.map(match => match.roundNumber));
    const championMatch = categoryMatches.find(match => match.roundNumber === totalRounds && match.winner);
    return {
      division: category.key,
      label: category.name,
      champion: championMatch ? entryName(championMatch.winner) : "",
      totalRounds,
      bracketSize: 2 ** totalRounds,
      rounds: Array.from({ length: totalRounds }, (_, index) =>
        categoryMatches.filter(match => match.roundNumber === index + 1)
      )
    };
  }).filter(bracket => bracket.rounds.length > 0);
  const canGenerateBrackets = eventDetails &&
    eventDetails.participantCount >= 2 &&
    categories.every(category => !category.participantCount || category.participantCount >= 2);
  const hasAnyWinner = matches.some(match => Boolean(match.winner) && !match.isBye);
  const canAddParticipant = eventDetails?.canManageEntries &&
    categories.length > 0 &&
    eventDetails.participantCount < eventDetails.maxEntries;
  const categoriesIncomplete = managedCategories.some(category =>
    typeof category.name !== "string" || !category.name.trim() || !category.genderDivision || !category.format
  );
  const selectedEntryCategory = categories.find(category => category.key === entryForm.categoryKey);
  const participantGroups = categories.map(category => ({
    division: category.key,
    label: categoryLabel(category),
    entries: eventDetails?.entries?.filter(entry => entry.categoryKey === category.key) || []
  }));

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">{scheduledOnly ? "MANAGE EVENTS" : "ADD EVENT"}</h1>
      <p className="page-description">{scheduledOnly
        ? "Manage scheduled events, categories, participants, brackets and results."
        : "Create date-range tournaments that reserve all active courts."}</p>

      {!scheduledOnly && <section className="admin-section">
        <h2>Add event</h2>
        <form className="admin-form" onSubmit={addEvent}>
          <label>Event name<input className="booking-input" placeholder="Enter event name" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required /></label>
          <label>Start date<span className="field-placeholder">Select a start date</span><input className="booking-input" type="date" min={today()} value={form.startDate} onChange={event => setForm({ ...form, startDate: event.target.value, endDate: form.endDate < event.target.value ? event.target.value : form.endDate })} required /></label>
          <label>End date<span className="field-placeholder">Select an end date</span><input className="booking-input" type="date" min={form.startDate || today()} value={form.endDate} onChange={event => setForm({ ...form, endDate: event.target.value })} required /></label>
          <label>Start time<span className="field-placeholder">Select start time</span><input className="booking-input" type="time" value={form.startTime} onChange={event => setForm({ ...form, startTime: event.target.value, endTime: form.endTime <= event.target.value ? event.target.value : form.endTime })} step="3600" required /></label>
          <label>End time<span className="field-placeholder">Select end time</span><input className="booking-input" type="time" min={form.startTime} value={form.endTime} onChange={event => setForm({ ...form, endTime: event.target.value })} step="3600" required /></label>
          <label>Maximum entries<input className="booking-input" type="number" min="2" max="128" value={form.maxEntries} onChange={event => setForm({ ...form, maxEntries: Number(event.target.value) })} required /></label>
          <label className="admin-form-wide">Description<textarea className="booking-input" rows="4" placeholder="Enter event details and schedule information" value={form.details} onChange={event => setForm({ ...form, details: event.target.value })} required /></label>
          <section className="admin-form-wide tournament-banner-upload">
            <h2>Event banner</h2>
            {eventImagePreview ? (
              <img className="admin-event-banner" src={eventImagePreview} alt="Event banner preview" />
            ) : (
              <div className="admin-event-banner-placeholder">Banner preview</div>
            )}
            <label>Upload banner image (JPG, PNG, or WebP; up to 5 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={event => setEventImage(event.target.files?.[0] || null)}
                disabled={busy}
              />
            </label>
          </section>
          <section className="admin-form-wide event-promotion-sponsors">
            <h2>Sponsorship</h2>
            {eventSponsors.map((sponsor, index) => (
              <div className="sponsor-editor-row" key={index}>
                <label>Sponsor name
                  <input className="booking-input" value={sponsor.name} onChange={event => updateEventSponsor(index, "name", event.target.value)} required />
                </label>
                <label>Contribution amount (₹)
                  <input className="booking-input" type="number" min="0" step="0.01" value={sponsor.contributionAmount} onChange={event => updateEventSponsor(index, "contributionAmount", event.target.value)} required />
                </label>
                <button type="button" className="table-action" onClick={() => setEventSponsors(current => current.filter((_, sponsorIndex) => sponsorIndex !== index))}>Remove sponsor</button>
              </div>
            ))}
            <button type="button" className="table-action" onClick={() => setEventSponsors(current => [...current, { name: "", contributionAmount: "" }])}>Add sponsor</button>
          </section>
          {(createEventError || createEventSuccess) && (
            <div className="admin-form-feedback">
              <FeedbackMessage>{createEventError}</FeedbackMessage>
              <FeedbackMessage type="success">{createEventSuccess}</FeedbackMessage>
            </div>
          )}
          <button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Add tournament"}</button>
        </form>
      </section>}

      {scheduledOnly && <section className="admin-section">
        <h2>Scheduled events</h2>
        <FeedbackMessage>{eventsError}</FeedbackMessage>
        <FeedbackMessage type="success">{scheduledSuccess}</FeedbackMessage>
        {events.length === 0 ? (eventsError ? null : <p>No events scheduled yet.</p>) : (
          <div className="managed-card-list">
            {events.map(item => (
              <article className="managed-card" key={item._id}>
                <div>
                  <h3>{item.title}</h3>
                  <p>{eventDateLabel(item)}</p>
                  {item.startTime && item.endTime && <p>{item.startTime} – {item.endTime}</p>}
                  <p>{item.participantCount || 0} / {item.maxEntries} entries</p>
                  <small>All active courts blocked during these hours</small>
                </div>
                <div className="managed-actions">
                  <button className="table-action" onClick={() => loadEventDetails(item._id)}>Manage participants</button>
                  <button className="table-action" disabled={busy} onClick={() => deleteEvent(item)}>Remove event</button>
                </div>
                <FeedbackMessage>{deleteEventError[item._id]}</FeedbackMessage>
              </article>
            ))}
          </div>
        )}
      </section>}

      {scheduledOnly && eventDetails && (
        <section className="admin-section tournament-management">
          <div className="admin-section-title">
            <h2>{eventDetails.title}</h2>
            <button className="table-action" onClick={() => setEventDetails(null)}>Close</button>
          </div>
          <FeedbackMessage>{detailsError}</FeedbackMessage>
          <p>{eventDateLabel(eventDetails)} · {eventDetails.startTime || "05:00"} – {eventDetails.endTime || "23:00"} · {eventDetails.participantCount} / {eventDetails.maxEntries} entries</p>

          <section className="admin-section category-management">
            <h3>Tournament categories</h3>
            <CategoryEditor categories={managedCategories} onChange={setManagedCategories} />
            {managedCategories.length === 0 && <p>Add and save a category before registering participants.</p>}
            {managedCategories.length > 0 && categoriesIncomplete && <p>Enter a name and select a division and format for each category.</p>}
            <button type="button" className="primary-button" disabled={busy || !eventDetails.canManageEntries || !managedCategories.length || categoriesIncomplete} onClick={saveCategories}>Save categories</button>
            <FeedbackMessage>{categoryError}</FeedbackMessage>
            <FeedbackMessage type="success">{categorySuccess}</FeedbackMessage>
            {!eventDetails.canManageEntries && <p className="registration-status">Categories are locked after the event ends.</p>}
          </section>

          {eventDetails.canManageEntries && (canAddParticipant || editingEntryId) && (
            <form className="admin-form participant-form" onSubmit={addParticipant}>
              <label className="admin-form-wide">Category
                <select className="booking-input" value={entryForm.categoryKey} onChange={event => setEntryForm({ ...entryForm, categoryKey: event.target.value, partnerName: "" })} required>
                  {categories.map(category => <option key={category.key} value={category.key}>{categoryLabel(category)}</option>)}
                </select>
              </label>
              <label className={categoryFormat(selectedEntryCategory || {}) === "duo" ? "" : "admin-form-wide"}>{categoryFormat(selectedEntryCategory || {}) === "duo" ? "Doubles player 1 name" : "Singles player name"}<input className="booking-input" ref={playerNameInputRef} value={entryForm.playerName} onChange={event => setEntryForm({ ...entryForm, playerName: event.target.value })} required /></label>
              {categoryFormat(selectedEntryCategory || {}) === "duo" && (
                <label>Doubles player 2 name<input className="booking-input" value={entryForm.partnerName} onChange={event => setEntryForm({ ...entryForm, partnerName: event.target.value })} required /></label>
              )}
              <label className="admin-form-wide">Phone number<sup>*</sup><input className="booking-input" type="tel" placeholder="e.g. 9876543210" required value={entryForm.phone} onChange={event => setEntryForm({ ...entryForm, phone: event.target.value })} /></label>
              {categoryFormat(selectedEntryCategory || {}) === "duo" && (
                <label className="admin-form-wide">Partner phone number<sup>*</sup><input className="booking-input" type="tel" placeholder="e.g. 9876543210" required value={entryForm.partnerPhone} onChange={event => setEntryForm({ ...entryForm, partnerPhone: event.target.value })} /></label>
              )}
              <p className="admin-form-wide">Participants only compete against entries in the same category.</p>
              <div className="managed-actions">
                <button className="primary-button" disabled={busy}>{editingEntryId ? "Save participant" : "Add participant"}</button>
                {editingEntryId && <button type="button" className="table-action" disabled={busy} onClick={cancelParticipantEdit}>Cancel edit</button>}
              </div>
            </form>
          )}
          <br/>
          <div className="admin-section-title">
            <h3>Registered participants</h3>
            <button type="button" className="table-action" disabled={busy} onClick={() => loadEventDetails(eventDetails._id)}>
              Refresh registrations
            </button>
          </div>
          <FeedbackMessage>{participantError}</FeedbackMessage>
          <FeedbackMessage type="success">{participantSuccess}</FeedbackMessage>
          {participantGroups.map(group => (
            <details className="participant-group" key={group.division}>
              <summary className="participant-group-summary">
                <span>{group.label}</span>
                <span className="participant-group-count">{group.entries.length}</span>
              </summary>
              {group.entries.length ? (
                <ol className="participant-list">
                  {group.entries.map(entry => (
                    <li className="participant-row" key={entry._id}>
                      <span>
                        {entryName(entry)}
                        <small>{entry.addedByAdmin ? "Added by admin" : "Registered online"}</small>
                      </span>
                      <span className="participant-phone">
                        {entry.phone ? (
                          <>
                            <a href={`tel:${entry.phone}`} className="phone-link">📞 {entry.phone}</a>
                            <a href={`https://wa.me/91${entry.phone}`} target="_blank" rel="noopener noreferrer" className="phone-link whatsapp">💬 WhatsApp</a>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </span>
                      {eventDetails.canManageEntries && (
                        <div className="managed-actions">
                          <button type="button" className="table-action" disabled={busy} onClick={() => editParticipant(entry)}>Edit</button>
                          <button type="button" className="table-action" disabled={busy} onClick={() => removeParticipant(entry)}>Delete</button>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              ) : <p>No participants registered in this category yet.</p>}
            </details>
          ))}

          {!eventDetails.bracketCreatedAt && (
            <>
              <button className="primary-button" disabled={busy || !canGenerateBrackets} onClick={generateBracket}>
                Generate category brackets
              </button>
            </>
          )}
          {!scoreEntryMatch && <FeedbackMessage>{bracketError}</FeedbackMessage>}
          <FeedbackMessage type="success">{bracketSuccess}</FeedbackMessage>
          {!eventDetails.bracketCreatedAt && !canGenerateBrackets && eventDetails.participantCount > 0 && (
            <p className="registration-status">Each populated category needs at least two entries before brackets can be generated.</p>
          )}

          {brackets.length > 0 && (
            <>
              {brackets.map(bracket => {
                const bracketDiv = bracket.division;
                const totalRounds = bracket.totalRounds;

                return (
                  <section className="division-bracket" key={bracketDiv}>
                    <h4>{bracket.label}{bracket.champion && (
                      <span className="champion-badge">🏆 Champion: {bracket.champion}</span>
                    )}{!hasAnyWinner && (
                      <button
                        type="button"
                        className="table-action"
                        disabled={busy || hasAnyWinner}
                        onClick={randomizeBracket}
                      >
                        {busy ? "Randomizing..." : "Randomize draw"}
                      </button>
                    )}</h4>
                    <div className="tournament-rounds tournament-bracket-rounds">
                      {bracket.rounds.map((roundMatches, roundIndex) => (
                        <section className="tournament-round" key={roundIndex}>
                          <h4>{roundLabel(roundIndex + 1, totalRounds)}</h4>
                          <div className="tournament-round-grid" style={{ "--bracket-size": bracket.bracketSize }}>
                            {roundMatches.map(match => {
                              const winnerId = match.winner?._id;
                              const hasBothPlayers = Boolean(match.player1 && match.player2);
                              const isFinalRound = roundIndex + 1 === totalRounds;
                              const matchLabel = isFinalRound ? "Final" : `Match ${match.matchNumber}`;
                              const scoreGames = splitMatchScore(match.score);
                              const matchRow = (entry, isTop) => {
                                const isWinner = Boolean(entry && winnerId === entry._id);
                                const isLoser = Boolean(entry && winnerId && !isWinner);
                                const canSelectWinner = hasBothPlayers && !match.isBye;
                                const name = matchEntryName(entry, match);
                                const points = entry ? sideScore(scoreGames, isTop) : "";
                                if (!name) return null;
                                return entry ? (
                                  <button
                                    type="button"
                                    className={`match-competitor${canSelectWinner ? " winner-selectable" : ""}${isWinner ? " winner-selected" : ""}${isLoser ? " winner-lost" : ""}`}
                                    disabled={busy || !canSelectWinner}
                                    aria-pressed={isWinner}
                                    aria-label={`${matchLabel}: select ${entryName(entry)} as winner`}
                                    onClick={() => setWinner(match, entry._id)}
                                  >
                                    <span className="match-competitor-name">{name}</span>
                                    {points ? <span className="match-score">{points}</span> : null}
                                    <strong>{isWinner ? isFinalRound ? "CHAMP" : "W" : isLoser ? "L" : ""}</strong>
                                  </button>
                                ) : (
                                  <div className="match-competitor empty" aria-label={name}>
                                    <span className="match-competitor-name">{name}</span>
                                  </div>
                                );
                              };
                              const rowStart = (match.matchNumber - 1) * (2 ** (roundIndex + 1)) + 1;
                              const rowSpan = 2 ** (roundIndex + 1);
                              const hasWinner = Boolean(match.winner);
                              const winnerFromTop = hasWinner && match.player1 && match.winner._id === match.player1._id;
                              const winnerFromBottom = hasWinner && match.player2 && match.winner._id === match.player2._id;
                              const isBye = match.isBye;
                              // CSS fork connectors: outgoing stub when this match
                              // feeds a next-round card, incoming fork when this
                              // card is fed by two matches from the previous round.
                              const hasNextRound = roundIndex + 1 < totalRounds;
                              const hasFeeders = roundIndex > 0;
                              const feederMatches = hasFeeders
                                ? bracket.rounds[roundIndex - 1].filter(feeder => Math.ceil(feeder.matchNumber / 2) === match.matchNumber)
                                : [];
                              const hasFeederWinner = feederMatches.some(feeder => feeder.winner);

                              return (
                                <article
                                  className={`tournament-match bracket-match${hasNextRound ? " has-next" : ""}${hasFeeders ? " has-feeders" : ""}${hasWinner ? " has-winner" : ""}${hasFeederWinner ? " has-feeder-winner" : ""}`}
                                  key={match._id}
                                  aria-label={matchLabel}
                                  style={{ gridRow: `${rowStart} / span ${rowSpan}`, "--bracket-span": rowSpan }}
                                >
                                  <div
                                    className={`bracket-match-content${hasWinner ? " has-winner" : ""}${winnerFromTop ? " winner-top" : ""}${winnerFromBottom ? " winner-bottom" : ""}${isBye ? " is-bye" : ""}`}
                                    style={{
                                      "--bracket-span": rowSpan,
                                    }}
                                  >
                                    <div className="match-header-row">
                                      <span className="match-header">{matchLabel}</span>
                                      {match.player1 && match.player2 && !match.isBye && (
                                        <span className="match-actions">
                                          {match.winner ? (
                                            <>
                                              <button
                                                type="button"
                                                className="match-action"
                                                disabled={busy}
                                                aria-label={`Edit score for ${matchLabel.toLowerCase()}`}
                                                onClick={() => openScoreEntry(match)}
                                              >
                                                Edit score
                                              </button>
                                              <button
                                                type="button"
                                                className="match-action"
                                                disabled={busy}
                                                aria-label={`Reset winner for ${matchLabel.toLowerCase()}`}
                                                onClick={() => setWinner(match, null)}
                                              >
                                                Reset
                                              </button>
                                            </>
                                          ) : (
                                            <button
                                              type="button"
                                              className="match-action"
                                              disabled={busy}
                                              aria-label={`Set score for ${matchLabel.toLowerCase()}`}
                                              onClick={() => openScoreEntry(match)}
                                            >
                                              Set score
                                            </button>
                                          )}
                                        </span>
                                      )}
                                    </div>
                                    {matchRow(match.player1, true)}
                                    {matchRow(match.player2, false)}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
                  </section>
                );
              })}
            </>
          )}
        </section>
      )}
    {scoreEntryMatch && (
      <div className="modal-backdrop" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <section className="admin-form score-entry-modal" style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "400px", width: "100%", background: "var(--bg-card)", color: "var(--text-primary)", border: "1px solid var(--border-color)", padding: "1.25rem", borderRadius: "10px", boxShadow: "0 8px 32px rgba(0,0,0,0.25)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <h2 style={{ margin: 0, fontSize: "1.125rem", fontWeight: 800 }}>Set match score</h2>
            <p style={{ margin: 0, fontSize: "0.875rem", color: "var(--text-secondary)" }}>{matchEntryName(scoreEntryMatch.player1, scoreEntryMatch)} vs {matchEntryName(scoreEntryMatch.player2, scoreEntryMatch)}</p>
          </div>
          <FeedbackMessage>{bracketError}</FeedbackMessage>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
            <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--text-secondary)" }}>{matchEntryName(scoreEntryMatch.player1, scoreEntryMatch)} score</span>
              <input
                className="booking-input"
                type="number"
                inputMode="numeric"
                min="0"
                max="99"
                value={topScore}
                onChange={e => setTopScore(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                required
                style={{ textAlign: "center", fontSize: "1.125rem", fontWeight: 700, width: "100%" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--text-secondary)" }}>{matchEntryName(scoreEntryMatch.player2, scoreEntryMatch)} score</span>
              <input
                className="booking-input"
                type="number"
                inputMode="numeric"
                min="0"
                max="99"
                value={bottomScore}
                onChange={e => setBottomScore(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                required
                style={{ textAlign: "center", fontSize: "1.125rem", fontWeight: 700, width: "100%" }}
              />
            </label>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="table-action" onClick={() => { setScoreEntryMatch(null); setTopScore(""); setBottomScore(""); }}>Cancel</button>
            <button className="primary-button" disabled={busy} onClick={saveScoreEntry}>{busy ? "Saving..." : "Save score"}</button>
          </div>
        </section>
      </div>
    )}
    </main>
  );
}
