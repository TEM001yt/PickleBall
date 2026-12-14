import { useEffect, useState } from "react";
import { apiRequest } from "../services/api";

const emptyCommunity = { name: "", details: "", whatsappUrl: "", instagramUrl: "" };

export default function AdminCommunity() {
  const [communities, setCommunities] = useState([]);
  const [form, setForm] = useState(emptyCommunity);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  const loadCommunities = async () => {
    try {
      const data = await apiRequest("/api/communities");
      setCommunities(data.communities || []);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const addCommunity = async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest("/api/communities", { method: "POST", body: JSON.stringify(form) });
      setSuccess(data.message);
      setForm(emptyCommunity);
      await loadCommunities();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteCommunity = async id => {
    if (!window.confirm("Remove this community link?")) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const data = await apiRequest(`/api/communities/${id}`, { method: "DELETE" });
      setSuccess(data.message);
      await loadCommunities();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page-container admin-page">
      <span className="eyebrow">VENUE CONTROL CENTRE</span>
      <h1 className="page-title">MANAGE COMMUNITY LINKS</h1>
      <p className="page-description">Share WhatsApp and Instagram communities with players.</p>
      {error && <p className="error-message">{error}</p>}
      {success && <p className="success-message">{success}</p>}

      <section className="admin-section">
        <h2>Add community</h2>
        <form className="admin-form" onSubmit={addCommunity}>
          <label>Community name<input className="booking-input" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required /></label>
          <label className="admin-form-wide">Details<textarea className="booking-input" rows="3" value={form.details} onChange={event => setForm({ ...form, details: event.target.value })} required /></label>
          <label>WhatsApp invite link<input className="booking-input" type="url" placeholder="https://chat.whatsapp.com/..." value={form.whatsappUrl} onChange={event => setForm({ ...form, whatsappUrl: event.target.value })} /></label>
          <label>Instagram link<input className="booking-input" type="url" placeholder="https://instagram.com/..." value={form.instagramUrl} onChange={event => setForm({ ...form, instagramUrl: event.target.value })} /></label>
          <button className="primary-button" disabled={busy}>{busy ? "Saving..." : "Add community"}</button>
        </form>
      </section>

      <section className="admin-section">
        <h2>Communities</h2>
        {communities.length === 0 ? <p>No communities added yet.</p> : (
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
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
