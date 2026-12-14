import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import "../styles/TournamentBracket.css";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const blankCategory = key => ({ key, name: "", genderDivision: "", format: "" });
const emptyEvent = {
  title: "",
  startDate: today(),
  endDate: today(),
  details: "",
  maxEntries: 16
};
const emptyEntry = { playerName: "", partnerName: "", categoryKey: "" };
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

const roundLabel = (round, total) => {
  if (round === total) return "Final";
  if (round === total - 1) return "Semi-finals";
  if (round === total - 2) return "Quarter-finals";
  return `Round of ${2 ** (total - round + 1)}`;
};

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

export default function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [eventDetails, setEventDetails] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const [managedCategories, setManagedCategories] = useState([]);
  const [entryForm, setEntryForm] = useState(emptyEntry);
  const [editingEntryId, setEditingEntryId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const loadEvents = async () => {
    try {
      const data = await apiRequest("/api/events/manage");
      setEvents(data.events || []);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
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
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const addEvent = async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest("/api/events", { method: "POST", body: JSON.stringify(form) });
      setSuccess(data.message);
      setForm({ ...emptyEvent, startDate: today(), endDate: today() });
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const addParticipant = async event => {
    event.preventDefault();
    if (!eventDetails) return;
    const category = eventDetails.categories.find(item => item.key === entryForm.categoryKey);
    if (!category) {
      setError("Select a valid category.");
      return;
    }
    if (eventDetails.bracketCreatedAt) {
      const change = editingEntryId ? "Editing this participant" : "Adding this participant";
      if (!window.confirm(`${change} will clear the current bracket and all selected winners. You can generate a new bracket afterward. Continue?`)) return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const endpoint = editingEntryId
        ? `/api/events/${eventDetails._id}/entries/${editingEntryId}`
        : `/api/events/${eventDetails._id}/entries`;
      const data = await apiRequest(endpoint, {
        method: editingEntryId ? "PATCH" : "POST",
        body: JSON.stringify({
          ...entryForm,
          partnerName: categoryFormat(category) === "duo" ? entryForm.partnerName : ""
        })
      });
      setSuccess(data.message);
      setEntryForm({ ...emptyEntry, categoryKey: eventDetails.categories[0]?.key || "" });
      setEditingEntryId("");
      await Promise.all([loadEventDetails(eventDetails._id), loadEvents()]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const editParticipant = entry => {
    setEditingEntryId(entry._id);
    setEntryForm({
      playerName: entry.playerName,
      partnerName: entry.partnerName || "",
      categoryKey: entry.categoryKey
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
    setError("");
    setSuccess("");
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
      setSuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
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
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/entries/${entry._id}`, { method: "DELETE" });
      setSuccess(data.message);
      cancelParticipantEdit();
      await Promise.all([loadEventDetails(eventDetails._id), loadEvents()]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const generateBracket = async () => {
    if (!eventDetails) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest(`/api/events/${eventDetails._id}/bracket`, { method: "POST" });
      setEventDetails(data.event);
      setSuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const setWinner = async (match, winnerId) => {
    if (!eventDetails) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest(`/api/events/matches/${match._id}/winner`, {
        method: "PATCH",
        body: JSON.stringify({ winnerId })
      });
      setEventDetails(data.event);
      setSuccess(data.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteEvent = async item => {
    if (!window.confirm("Remove this event, its participants, and its bracket?")) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest(`/api/events/${item._id}`, { method: "DELETE" });
      if (eventDetails?._id === item._id) setEventDetails(null);
      setSuccess(data.message);
      await loadEvents();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const matches = eventDetails?.matches || [];
  const categories = eventDetails?.categories || [];
  const brackets = categories.map(category => {
    const categoryMatches = matches.filter(match => match.division === category.key);
    const totalRounds = Math.max(0, ...categoryMatches.map(match => match.roundNumber));
    return {
      division: category.key,
      label: category.name,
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
      <h1 className="page-title">MANAGE TOURNAMENTS</h1>
      <p className="page-description">Create date-range tournaments that reserve all active courts, add participants, and advance winners without displaying scores.</p>
      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

      <section className="admin-section">
        <h2>Add event</h2>
        <form className="admin-form" onSubmit={addEvent}>
          <label>Event name<input className="booking-input" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required /></label>
          <label>Start date<input className="booking-input" type="date" min={today()} value={form.startDate} onChange={event => setForm({ ...form, startDate: event.target.value, endDate: form.endDate < event.target.value ? event.target.value : form.endDate })} required /></label>
          <label>End date<input className="booking-input" type="date" min={form.startDate} value={form.endDate} onChange={event => setForm({ ...form, endDate: event.target.value })} required /></label>
          <label>Maximum entries<input className="booking-input" type="number" min="2" max="128" value={form.maxEntries} onChange={event => setForm({ ...form, maxEntries: Number(event.target.value) })} required /></label>
          <label className="admin-form-wide">Description<textarea className="booking-input" rows="4" value={form.details} onChange={event => setForm({ ...form, details: event.target.value })} required /></label>
          <button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Add tournament"}</button>
        </form>
      </section>

      <section className="admin-section">
        <h2>Scheduled events</h2>
        {events.length === 0 ? <p>No events scheduled yet.</p> : (
          <div className="managed-card-list">
            {events.map(item => (
              <article className="managed-card" key={item._id}>
                <div>
                  <h3>{item.title}</h3>
                  <p>{eventDateLabel(item)}</p>
                  <p>{item.participantCount || 0} / {item.maxEntries} entries</p>
                  <small>All active courts blocked for these dates</small>
                </div>
                <div className="managed-actions">
                  <button className="table-action" onClick={() => loadEventDetails(item._id)}>Manage participants</button>
                  <button className="table-action" disabled={busy} onClick={() => deleteEvent(item)}>Remove event</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {eventDetails && (
        <section className="admin-section tournament-management">
          <div className="admin-section-title">
            <h2>{eventDetails.title}</h2>
            <button className="table-action" onClick={() => setEventDetails(null)}>Close</button>
          </div>
          <p>{eventDateLabel(eventDetails)} · {eventDetails.participantCount} / {eventDetails.maxEntries} entries</p>

          <section className="admin-section category-management">
            <h3>Tournament categories</h3>
            <CategoryEditor categories={managedCategories} onChange={setManagedCategories} />
            {managedCategories.length === 0 && <p>Add and save a category before registering participants.</p>}
            {managedCategories.length > 0 && categoriesIncomplete && <p>Enter a name and select a division and format for each category.</p>}
            <button type="button" className="primary-button" disabled={busy || !eventDetails.canManageEntries || !managedCategories.length || categoriesIncomplete} onClick={saveCategories}>Save categories</button>
            {!eventDetails.canManageEntries && <p className="registration-status">Categories are locked after the event ends.</p>}
          </section>

          {eventDetails.canManageEntries && (canAddParticipant || editingEntryId) && (
            <form className="admin-form participant-form" onSubmit={addParticipant}>
              <label>Category
                <select className="booking-input" value={entryForm.categoryKey} onChange={event => setEntryForm({ ...entryForm, categoryKey: event.target.value, partnerName: "" })} required>
                  {categories.map(category => <option key={category.key} value={category.key}>{categoryLabel(category)}</option>)}
                </select>
              </label>
              <label>{categoryFormat(selectedEntryCategory || {}) === "duo" ? "Doubles player 1 name" : "Singles player name"}<input className="booking-input" value={entryForm.playerName} onChange={event => setEntryForm({ ...entryForm, playerName: event.target.value })} required /></label>
              {categoryFormat(selectedEntryCategory || {}) === "duo" && (
                <label>Doubles player 2 name<input className="booking-input" value={entryForm.partnerName} onChange={event => setEntryForm({ ...entryForm, partnerName: event.target.value })} required /></label>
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
            <button className="primary-button" disabled={busy || !canGenerateBrackets} onClick={generateBracket}>
              Generate category brackets
            </button>
          )}
          {!eventDetails.bracketCreatedAt && !canGenerateBrackets && eventDetails.participantCount > 0 && (
            <p className="registration-status">Each populated category needs at least two entries before brackets can be generated.</p>
          )}

          {brackets.length > 0 && (
            <>
              {brackets.map(bracket => (
                <section className="division-bracket" key={bracket.division}>
                  <h4>{bracket.label}</h4>
                  <div className="tournament-rounds tournament-bracket-rounds">
                    {bracket.rounds.map((roundMatches, roundIndex) => (
                      <section className="tournament-round" key={roundIndex}>
                        <h4>{roundLabel(roundIndex + 1, bracket.totalRounds)}</h4>
                        <div className="tournament-round-grid" style={{ "--bracket-size": bracket.bracketSize }}>
                          {roundMatches.map(match => {
                            const winnerId = match.winner?._id;
                            const hasBothPlayers = Boolean(match.player1 && match.player2);
                            const matchRow = entry => {
                              const isWinner = Boolean(entry && winnerId === entry._id);
                              const isLoser = Boolean(entry && winnerId && !isWinner);
                              const canSelectWinner = hasBothPlayers && !match.isBye;
                              const name = matchEntryName(entry, match);
                              if (!name) return null;
                              return entry ? (
                                <button
                                  type="button"
                                  className={`match-competitor${canSelectWinner ? " winner-selectable" : ""}${isWinner ? " winner-selected" : ""}${isLoser ? " winner-lost" : ""}`}
                                  disabled={busy || !canSelectWinner}
                                  aria-pressed={isWinner}
                                  aria-label={`Match ${match.matchNumber}: select ${entryName(entry)} as winner`}
                                  onClick={() => setWinner(match, entry._id)}
                                >
                                  <span>{name}</span>
                                  <strong>{isWinner ? roundIndex + 1 === bracket.totalRounds ? "CHAMP" : "W" : isLoser ? "L" : ""}</strong>
                                </button>
                              ) : (
                                <div className="match-competitor empty" aria-label={name}>
                                  <span>{name}</span>
                                </div>
                              );
                            };
                            const rowStart = (match.matchNumber - 1) * (2 ** (roundIndex + 1)) + 1;
                            const rowSpan = 2 ** (roundIndex + 1);
                            return (
                              <article
                                className="tournament-match bracket-match"
                                key={match._id}
                                aria-label={`Match ${match.matchNumber}`}
                                style={{ gridRow: `${rowStart} / span ${rowSpan}` }}
                              >
                                {roundIndex > 0 && <span className="bracket-connector-in" aria-hidden="true" />}
                                {roundIndex < bracket.totalRounds - 1 && <span className="bracket-connector-out" aria-hidden="true" />}
                                <div className="bracket-match-content">
                                  {match.winner && !match.isBye && (
                                    <button
                                      type="button"
                                      className="match-reset"
                                      disabled={busy}
                                      aria-label={`Undo winner for match ${match.matchNumber}`}
                                      onClick={() => setWinner(match, null)}
                                    >
                                      Undo
                                    </button>
                                  )}
                                  {matchRow(match.player1)}
                                  {matchRow(match.player2)}
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </section>
      )}
    </main>
  );
}
