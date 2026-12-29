import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { clearSession, getStoredUser } from "../utils/auth";

export default function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await apiRequest("/api/users/me");
        setUser(data.user);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const startEdit = () => {
    setForm({
      name: user?.name || "",
      skillLevel: user?.skillLevel || "Beginner",
      location: user?.location || "",
      phone: user?.phone || "",
      bio: user?.bio || "",
    });
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setForm({});
  };

  const saveChanges = async () => {
    setSaving(true);
    try {
      const data = await apiRequest("/api/users/me", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setUser(data.user);
      localStorage.setItem("user", JSON.stringify(data.user));
      setToast("Profile updated successfully");
      setTimeout(() => setToast(""), 2500);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    clearSession("player");
    navigate("/login");
  };

  if (loading) {
    return (
      <main className="page-container">
        <div className="skeleton-card" style={{ padding: 20 }}>
          <div className="skeleton-row skeleton-row-first" style={{ width: "70%" }} />
          <div className="skeleton-row skeleton-row-mid" style={{ width: "50%" }} />
          <div className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="page-container">
        <h1>Login Required</h1>
        <p>{error || "Please login to view your profile."}</p>
        <button className="auth-button" onClick={() => navigate("/login")}>
          Login
        </button>
      </main>
    );
  }

  const initial = (user.name || "M").charAt(0).toUpperCase();
  const avatarSrc = user.profilePic;

  const tiles = [
    { label: "SKILL LEVEL", value: user.skillLevel || "Not set" },
    { label: "LOCATION", value: user.location || "Not set" },
    { label: "PHONE", value: user.phone || "Not set" },
  ];

  return (
    <main className="page-container">
      <style>{`
        .profile-card-pro { max-width: 820px; margin: 0 auto; }
        .profile-card-pro .profile-header { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 1.25rem 1.5rem; border-radius: 12px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); margin-bottom: 1.25rem; }
        .profile-card-pro .avatar { width: 52px; height: 52px; border-radius: 50%; background: rgba(212,255,89,0.12); border: 2px solid #D4FF59; color: #D4FF59; display: flex; align-items: center; justify-content: center; font-family: var(--font-display); font-weight: 900; font-size: 1.25rem; overflow: hidden; }
        .profile-card-pro .avatar img { width: 100%; height: 100%; object-fit: cover; }
        .profile-card-pro .profile-identity { flex: 1; min-width: 0; }
        .profile-card-pro .profile-name { font-family: var(--font-sans); font-weight: 700; font-size: 1.1rem; margin: 0; color: var(--text-primary); }
        .profile-card-pro .profile-email { font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-secondary); margin: 0.2rem 0 0; }
        .profile-card-pro .quick-links { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .profile-card-pro .quick-pill { font-family: var(--font-mono); font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; padding: 0.45rem 0.9rem; border-radius: 9999px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: var(--text-primary); text-decoration: none; transition: all 0.2s ease; }
        .profile-card-pro .quick-pill:hover { border-color: #D4FF59; color: #D4FF59; background: rgba(212,255,89,0.08); transform: translateY(-1px); }
        [data-theme="light"] .profile-card-pro .quick-pill:hover { border-color: #15803D; color: #15803D; }
        .profile-card-pro .player-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
        @media (max-width: 600px) { .profile-card-pro .player-grid { grid-template-columns: 1fr; } }
        .profile-card-pro .tile { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 1rem 1.25rem; }
        .profile-card-pro .tile-label { font-family: var(--font-mono); font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-secondary); margin-bottom: 0.35rem; }
        .profile-card-pro .tile-value { font-family: var(--font-sans); font-weight: 600; color: var(--text-primary); }
        .profile-card-pro .tile-value.muted { color: var(--text-secondary); }
        .profile-card-pro .logout-pill { border-radius: 9999px; padding: 0.7rem 1.5rem; font-family: var(--font-mono); font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; border: 1.5px solid rgba(248,113,113,0.45); background: rgba(248,113,113,0.08); color: #F87171; cursor: pointer; transition: all 0.2s ease; }
        .profile-card-pro .logout-pill:hover { background: #EF4444; color: #ffffff; border-color: #EF4444; }
        .profile-card-pro .edit-pill { border-radius: 9999px; padding: 0.5rem 1.1rem; font-family: var(--font-mono); font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; border: 1.5px solid rgba(212,255,89,0.45); background: rgba(212,255,89,0.08); color: #D4FF59; cursor: pointer; }
        .profile-card-pro input, .profile-card-pro textarea, .profile-card-pro select { width: 100%; padding: 0.5rem 0.75rem; border-radius: 8px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04); color: var(--text-primary); font-family: var(--font-sans); }
      `}</style>

      <span className="eyebrow" style={{ fontFamily: "var(--font-mono)", textTransform: "uppercase", letterSpacing: "0.12em" }}>
        PLAYER ACCOUNT
      </span>
      <h1 className="page-title" style={{ fontFamily: "var(--font-display)", fontWeight: 900, fontStyle: "italic", textTransform: "uppercase" }}>
        MY PROFILE
      </h1>

      {toast && <div style={{ position: "fixed", top: 20, right: 20, background: "#D4FF59", color: "#090D0E", padding: "0.6rem 1rem", borderRadius: 8, fontWeight: 700, zIndex: 999 }}>{toast}</div>}

      <div className="profile-card-pro">
        <div className="profile-header">
          <div className="avatar">
            {avatarSrc ? <img src={avatarSrc} alt={user.name} /> : initial}
          </div>
          <div className="profile-identity">
            {editing ? (
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            ) : (
              <p className="profile-name">{user.name}</p>
            )}
            <p className="profile-email">{user.email}</p>
          </div>
          <div className="quick-links">
            <Link to="/my-bookings" className="quick-pill">My Bookings</Link>
            <Link to="/my-membership" className="quick-pill">My Membership</Link>
            {!editing ? (
              <button className="edit-pill" onClick={startEdit}>Edit Profile</button>
            ) : (
              <>
                <button className="edit-pill" onClick={saveChanges} disabled={saving}>{saving ? "Saving..." : "Save Changes"}</button>
                <button className="edit-pill" onClick={cancelEdit}>Cancel</button>
              </>
            )}
          </div>
        </div>

        <div className="player-grid">
          {tiles.map((t) => {
            const key = t.label === "SKILL LEVEL" ? "skillLevel" : t.label === "LOCATION" ? "location" : "phone";
            return (
              <div className="tile" key={t.label}>
                <div className="tile-label">{t.label}</div>
                {editing ? (
                  key === "skillLevel" ? (
                    <select value={form.skillLevel} onChange={(e) => setForm({ ...form, skillLevel: e.target.value })}>
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Professional">Professional</option>
                    </select>
                  ) : (
                    <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                  )
                ) : (
                  <div className={`tile-value ${t.value === "Not set" ? "muted" : ""}`}>{t.value}</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="tile" style={{ marginTop: "1rem" }}>
          <div className="tile-label">BIO</div>
          {editing ? (
            <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          ) : (
            <div className={`tile-value ${!user.bio ? "muted" : ""}`}>{user.bio || "No bio added"}</div>
          )}
        </div>

        <div style={{ marginTop: "1.5rem", textAlign: "center" }}>
          <button className="logout-pill" onClick={logout}>Logout</button>
        </div>
      </div>
    </main>
  );
}
