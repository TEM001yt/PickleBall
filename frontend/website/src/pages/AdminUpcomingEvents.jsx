import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const emptyEvent = () => ({
  title: "",
  startDate: today(),
  endDate: today(),
  details: "",
  maxEntries: 16
});
const emptySponsor = () => ({ name: "", contributionAmount: "" });

function SponsorEditor({ sponsors, onChange }) {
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
            <input className="booking-input" value={sponsor.name} onChange={event => updateSponsor(index, "name", event.target.value)} required />
          </label>
          <label>Contribution amount (₹)
            <input className="booking-input" type="number" min="0" step="0.01" value={sponsor.contributionAmount} onChange={event => updateSponsor(index, "contributionAmount", event.target.value)} required />
          </label>
          <button type="button" className="table-action" onClick={() => onChange(sponsors.filter((_, itemIndex) => itemIndex !== index))}>
            Remove sponsor
          </button>
        </div>
      ))}
      <button type="button" className="table-action" onClick={() => onChange([...sponsors, emptySponsor()])}>
        Add sponsor
      </button>
    </div>
  );
}

export default function AdminUpcomingEvents() {
  const [form, setForm] = useState(emptyEvent);
  const [sponsors, setSponsors] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return undefined;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  const addUpcomingEvent = async event => {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, String(value)));
      body.append("sponsors", JSON.stringify(sponsors));
      if (imageFile) body.append("image", imageFile);
      const result = await apiRequest("/api/events", { method: "POST", body });
      setSuccess(result.message);
      setForm(emptyEvent());
      setSponsors([]);
      setImageFile(null);
      formElement.reset();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">ADD UPCOMING TOURNAMENT</h1>
      <p className="page-description">Add the tournament details, upload its banner, and enter sponsor contributions.</p>
      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

      <form className="admin-form upcoming-event-promotion-form" onSubmit={addUpcomingEvent}>
        <label>Tournament name
          <input className="booking-input" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required />
        </label>
        <label>Maximum entries
          <input className="booking-input" type="number" min="2" max="128" value={form.maxEntries} onChange={event => setForm({ ...form, maxEntries: Number(event.target.value) })} required />
        </label>
        <label>Start date
          <input
            className="booking-input"
            type="date"
            min={today()}
            value={form.startDate}
            onChange={event => setForm({
              ...form,
              startDate: event.target.value,
              endDate: form.endDate < event.target.value ? event.target.value : form.endDate
            })}
            required
          />
        </label>
        <label>End date
          <input className="booking-input" type="date" min={form.startDate} value={form.endDate} onChange={event => setForm({ ...form, endDate: event.target.value })} required />
        </label>
        <label className="admin-form-wide">Description
          <textarea className="booking-input" rows="4" value={form.details} onChange={event => setForm({ ...form, details: event.target.value })} required />
        </label>

        <section className="admin-form-wide tournament-banner-upload">
          <h2>Tournament banner</h2>
          {imagePreview ? (
            <img className="admin-event-banner" src={imagePreview} alt="Tournament banner preview" />
          ) : (
            <div className="admin-event-banner-placeholder">Banner preview</div>
          )}
          <label>Upload banner image (JPG, PNG, or WebP; up to 5 MB)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={event => setImageFile(event.target.files?.[0] || null)}
              required
            />
          </label>
          {imageFile && <small>Selected image: {imageFile.name}</small>}
        </section>

        <section className="admin-form-wide event-promotion-sponsors">
          <h2>Sponsorship</h2>
          <SponsorEditor sponsors={sponsors} onChange={setSponsors} />
        </section>

        <button className="primary-button" disabled={busy}>
          {busy ? "Saving..." : "Add upcoming tournament"}
        </button>
      </form>
    </main>
  );
}
