import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const emptySponsor = () => ({ name: "", contributionAmount: "" });

function SponsorEditor({ sponsors, onChange, disabled = false }) {
  const updateSponsor = (index, field, value) => {
    onChange(sponsors.map((sponsor, itemIndex) =>
      itemIndex === index ? { ...sponsor, [field]: value } : sponsor
    ));
  };

  return (
    <div className="sponsor-editor">
      {sponsors.map((sponsor, index) => (
        <div className="sponsor-editor-row" key={index}>
          <label>Sponsor name
            <input
              className="booking-input"
              value={sponsor.name}
              onChange={event => updateSponsor(index, "name", event.target.value)}
              required
              disabled={disabled}
            />
          </label>
          <label>Contribution amount (₹)
            <input
              className="booking-input"
              type="number"
              min="0"
              step="0.01"
              value={sponsor.contributionAmount}
              onChange={event => updateSponsor(index, "contributionAmount", event.target.value)}
              required
              disabled={disabled}
            />
          </label>
          <button
            type="button"
            className="table-action"
            onClick={() => onChange(sponsors.filter((_, itemIndex) => itemIndex !== index))}
            disabled={disabled}
          >
            Remove sponsor
          </button>
        </div>
      ))}
      <button
        type="button"
        className="table-action"
        onClick={() => onChange([...sponsors, emptySponsor()])}
        disabled={disabled}
      >
        Add sponsor
      </button>
    </div>
  );
}

function TournamentSummaryCard({ event, onManageParticipants }) {
  const formatDate = dateStr => {
    if (!dateStr) return "";
    const date = new Date(`${dateStr}T00:00:00`);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const formatCategories = categories => {
    if (!categories || categories.length === 0) return "No categories defined";
    return categories.map(c => `${c.name} (${c.genderDivision}, ${c.format})`).join(", ");
  };

  return (
    <div className="tournament-summary-card">
      <div className="tournament-summary-header">
        <h2 className="tournament-summary-title">{event.title}</h2>
        <button
          type="button"
          className="table-action manage-participants-btn"
          onClick={onManageParticipants}
        >
          Manage participants
        </button>
      </div>
      <div className="tournament-summary-grid">
        <div className="summary-item">
          <span className="summary-label">Dates</span>
          <span className="summary-value">
            {formatDate(event.startDate)} – {formatDate(event.endDate)}
          </span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Max entries</span>
          <span className="summary-value">{event.maxEntries}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Categories</span>
          <span className="summary-value">{formatCategories(event.categories)}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Current participants</span>
          <span className="summary-value">
            {event.participantCount || 0} / {event.maxEntries}
          </span>
        </div>
        {event.details && (
          <div className="summary-item summary-item-wide">
            <span className="summary-label">Description</span>
            <span className="summary-value">{event.details}</span>
          </div>
        )}
      </div>
      {event.image && (
        <div className="tournament-summary-banner">
          <img src={event.image} alt={`${event.title} banner`} />
        </div>
      )}
    </div>
  );
}

export default function AdminUpcomingEvents() {
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [sponsors, setSponsors] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [loadError, setLoadError] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const [promotionFeedback, setPromotionFeedback] = useState(null);
  const [bannerFeedback, setBannerFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [showManageParticipants, setShowManageParticipants] = useState(false);

  useEffect(() => {
    const fetchTournaments = async () => {
      try {
        setLoadingTournaments(true);
        const result = await apiRequest("/api/events/manage");
        if (result.success && result.events) {
          setTournaments(result.events);
        } else {
          setLoadError(result.message || "Could not load tournaments");
        }
      } catch (err) {
        setLoadError(err.message || "Could not load tournaments");
      } finally {
        setLoadingTournaments(false);
      }
    };
    fetchTournaments();
  }, []);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return undefined;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  useEffect(() => {
    if (selectedTournamentId) {
      const tournament = tournaments.find(t => String(t._id) === selectedTournamentId);
      if (tournament) {
        setSelectedTournament(tournament);
        setSponsors(tournament.sponsors || []);
        setImagePreview(tournament.image || "");
        setImageFile(null);
      }
    } else {
      setSelectedTournament(null);
      setSponsors([]);
      setImagePreview("");
      setImageFile(null);
    }
    setSelectionError("");
    setPromotionFeedback(null);
    setBannerFeedback(null);
  }, [selectedTournamentId, tournaments]);

  const handleTournamentSelect = event => {
    setSelectedTournamentId(event.target.value);
  };

  const updatePromotion = async event => {
    event.preventDefault();
    if (!selectedTournament) {
      setSelectionError("Please select a tournament first.");
      return;
    }
    const formElement = event.currentTarget;
    setBusy(true);
    setPromotionFeedback(null);
    try {
      const body = new FormData();
      body.append("sponsors", JSON.stringify(sponsors));
      if (imageFile) body.append("image", imageFile);
      const result = await apiRequest(`/api/events/${selectedTournament._id}/promotion`, {
        method: "PATCH",
        body
      });
      setPromotionFeedback({ type: "success", message: result.message });
      setSelectedTournament(prev => prev ? { ...prev, ...result.event } : null);
      if (result.event?.image) {
        setImagePreview(result.event.image);
      }
      setImageFile(null);
      formElement.reset();
    } catch (requestError) {
      setPromotionFeedback({ type: "error", message: requestError.message });
    } finally {
      setBusy(false);
    }
  };

  const removeBanner = async () => {
    if (!selectedTournament) return;
    setBusy(true);
    setBannerFeedback(null);
    try {
      const body = new FormData();
      body.append("sponsors", JSON.stringify(sponsors));
      body.append("removeImage", "true");
      const result = await apiRequest(`/api/events/${selectedTournament._id}/promotion`, {
        method: "PATCH",
        body
      });
      setBannerFeedback({ type: "success", message: result.message });
      setSelectedTournament(prev => prev ? { ...prev, ...result.event } : null);
      setImagePreview("");
      setImageFile(null);
    } catch (requestError) {
      setBannerFeedback({ type: "error", message: requestError.message });
    } finally {
      setBusy(false);
    }
  };

  const handleManageParticipants = () => {
    setShowManageParticipants(true);
  };

  const handleCloseManageParticipants = () => {
    setShowManageParticipants(false);
  };

  if (loadingTournaments) {
    return (
      <main className="page-container admin-page">
        <span className="eyebrow">VENUE CONTROL CENTRE</span>
        <h1 className="page-title">TOURNAMENT PROMOTION</h1>
        <div className="loading-state">Loading tournaments...</div>
      </main>
    );
  }

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">TOURNAMENT PROMOTION</h1>
      <p className="page-description">
        Select an existing tournament to manage its banner and sponsor contributions.
        Tournaments are created in the <strong>Events</strong> section first.
      </p>
      <section className="tournament-selector-section">
        <FeedbackMessage>{loadError}</FeedbackMessage>
        <FeedbackMessage>{selectionError}</FeedbackMessage>
        <label className="tournament-selector-label">
          Select Tournament
          <select
            className="booking-input tournament-select"
            value={selectedTournamentId}
            onChange={handleTournamentSelect}
            disabled={tournaments.length === 0}
          >
            <option value="">— Choose a tournament —</option>
            {tournaments.map(tournament => (
              <option key={tournament._id} value={tournament._id}>
                {tournament.title} ({tournament.startDate} – {tournament.endDate})
              </option>
            ))}
          </select>
        </label>
        {tournaments.length === 0 && !loadError && (
          <p className="no-tournaments-hint">
            No tournaments exist yet. <a href="/admin/events">Create one in Events →</a>
          </p>
        )}
      </section>

      {selectedTournament && (
        <>
          <TournamentSummaryCard
            event={selectedTournament}
            onManageParticipants={handleManageParticipants}
          />

          <form className="admin-form upcoming-event-promotion-form" onSubmit={updatePromotion}>
            <section className="admin-form-wide tournament-banner-upload">
              <h2>Tournament banner</h2>
              {imagePreview ? (
                <>
                  <img className="admin-event-banner" src={imagePreview} alt="Tournament banner preview" />
                  <button
                    type="button"
                    className="table-action remove-banner-btn"
                    onClick={removeBanner}
                    disabled={busy}
                  >
                    Remove banner
                  </button>
                  {bannerFeedback && <FeedbackMessage type={bannerFeedback.type}>{bannerFeedback.message}</FeedbackMessage>}
                </>
              ) : (
                <div className="admin-event-banner-placeholder">Banner preview</div>
              )}
              <label>Upload banner image (JPG, PNG, or WebP; up to 5 MB)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={event => setImageFile(event.target.files?.[0] || null)}
                  disabled={busy}
                />
              </label>
              {imageFile && <small>Selected image: {imageFile.name}</small>}
            </section>

            <section className="admin-form-wide event-promotion-sponsors">
              <h2>Sponsorship</h2>
              <SponsorEditor sponsors={sponsors} onChange={setSponsors} disabled={busy} />
            </section>

            <button className="primary-button" disabled={busy}>
              {busy ? "Saving..." : "Save banner & sponsors"}
            </button>
            {promotionFeedback && (
              <div className="admin-form-feedback">
                <FeedbackMessage type={promotionFeedback.type}>
                  {promotionFeedback.message}
                </FeedbackMessage>
              </div>
            )}
          </form>
        </>
      )}

      {showManageParticipants && (
        <div className="manage-participants-overlay" onClick={handleCloseManageParticipants}>
          <div className="manage-participants-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Manage participants for {selectedTournament?.title}</h3>
              <button type="button" className="modal-close" onClick={handleCloseManageParticipants}>×</button>
            </div>
            <p className="modal-note">
              Participant management is handled in the <strong>Events</strong> section.
              <br />
              <a href={`/admin/events/${selectedTournament?._id}/manage`} target="_blank" rel="noopener noreferrer">
                Open participant management →
              </a>
            </p>
            <button className="primary-button" onClick={handleCloseManageParticipants}>Close</button>
          </div>
        </div>
      )}
    </main>
  );
}