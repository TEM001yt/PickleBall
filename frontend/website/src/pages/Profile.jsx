
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import { clearSession } from "../utils/auth";

export default function Profile() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await apiRequest("/api/users/me");
        setUser(data.user);

      } catch (err) {
        // Only a real 401 (handled in apiRequest via clearSession) means
        // the session is dead. Transient failures keep the stored
        // token/user so the customer isn't logged out by a blip.
        setError(err.message);

      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const logout = () => {
    clearSession("player");
    navigate("/login");
  };

  if (loading) {
    return <main className="page-container">
        <div className="skeleton-card" style={{ padding: 20 }}>
          <div className="skeleton-row skeleton-row-first" style={{ width: "70%" }} />
          <div className="skeleton-row skeleton-row-mid" style={{ width: "50%" }} />
          <div className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
        </div>
      </main>;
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

  return (
    <main className="page-container">
      <span className="eyebrow">PLAYER ACCOUNT</span>

      <h1 className="page-title">MY PROFILE</h1>

      <div className="profile-card">
        <h2>{user.name}</h2>

        <p>{user.email}</p>

        <div className="profile-details">
          <p><strong>Skill Level:</strong> {user.skillLevel}</p>
          <p><strong>Location:</strong> {user.location || "Not provided"}</p>
          <p><strong>Phone:</strong> {user.phone || "Not provided"}</p>
          <p><strong>Position:</strong> {user.preferredPosition}</p>
          <p><strong>Bio:</strong> {user.bio || "No bio added"}</p>
        </div>

        <button className="auth-button" onClick={logout}>
          Logout
        </button>
      </div>
    </main>
  );
}
