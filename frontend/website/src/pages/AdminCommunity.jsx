import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import FeedbackMessage from "../components/FeedbackMessage";

const emptyCommunity = { name: "", details: "", whatsappUrl: "", instagramUrl: "" };

export default function AdminCommunity() {
  const [communities, setCommunities] = useState([]);
  const [form, setForm] = useState(emptyCommunity);
  const [loadError, setLoadError] = useState("");
  const [formFeedback, setFormFeedback] = useState(null);
  const [communityFeedback, setCommunityFeedback] = useState({});
  const [deleteSuccess, setDeleteSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const loadCommunities = async () => {
    try {
      const data = await apiRequest("/api/communities");
      setCommunities(data.communities || []);
      setLoadError("");
    } catch (requestError) {
      setLoadError(requestError.message);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const addCommunity = async event => {
    event.preventDefault();
    setBusy(true);
    setFormFeedback(null);
    try {
      const data = await apiRequest("/api/communities", { method: "POST", body: JSON.stringify(form) });
      setFormFeedback({ type: "success", message: data.message });
      setForm(emptyCommunity);
      await loadCommunities();
    } catch (requestError) {
      setFormFeedback({ type: "error", message: requestError.message });
    } finally {
      setBusy(false);
    }
  };

  const deleteCommunity = async id => {
    if (!window.confirm("Remove this community link?")) return;
    setCommunityFeedback(current => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    setDeleteSuccess("");
    setBusy(true);
    try {
      const data = await apiRequest(`/api/communities/${id}`, { method: "DELETE" });
      setDeleteSuccess(data.message);
      await loadCommunities();
    } catch (requestError) {
      setCommunityFeedback(current => ({
        ...current,
        [id]: { type: "error", message: requestError.message }
      }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">MANAGE COMMUNITY LINKS</h1>
      <p className="page-description">Share WhatsApp and Instagram communities with players.</p>

      <section className="admin-section">
        <h2>Add community</h2>
        <form className="admin-form" onSubmit={addCommunity}>
          <label>Community name<input className="booking-input" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required /></label>
          <label className="admin-form-wide">Details<textarea className="booking-input" rows="3" value={form.details} onChange={event => setForm({ ...form, details: event.target.value })} required /></label>
          <label>WhatsApp invite link<input className="booking-input" type="url" placeholder="https://chat.whatsapp.com/..." value={form.whatsappUrl} onChange={event => setForm({ ...form, whatsappUrl: event.target.value })} /></label>
          <label>Instagram link<input className="booking-input" type="url" placeholder="https://instagram.com/..." value={form.instagramUrl} onChange={event => setForm({ ...form, instagramUrl: event.target.value })} /></label>
          <button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Add community"}</button>
          {formFeedback && (
            <div className="admin-form-feedback">
              <FeedbackMessage type={formFeedback.type}>{formFeedback.message}</FeedbackMessage>
            </div>
          )}
        </form>
      </section>

      <section className="admin-section">
        <h2>Communities</h2>
        <FeedbackMessage>{loadError}</FeedbackMessage>
        <FeedbackMessage type="success">{deleteSuccess}</FeedbackMessage>
        {communities.length === 0 ? (loadError ? null : <p>No communities added yet.</p>) : (
          <div className="managed-card-list">
            {communities.map(item => (
              <article className="managed-card" key={item._id}>
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.details}</p>
                  <div className="community-links">
                    {item.whatsappUrl && <a href={item.whatsappUrl} target="_blank" rel="noreferrer">WhatsApp</a>}
                    {item.instagramUrl && <a href={item.instagramUrl} target="_blank" rel="noreferrer">Instagram</a>}
                  </div>
                </div>
                <button className="table-action" disabled={busy} onClick={() => deleteCommunity(item._id)}>Remove</button>
                <FeedbackMessage>{communityFeedback[item._id]?.message}</FeedbackMessage>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
