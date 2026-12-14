import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiRequest("/api/admin/login", {
        method: "POST",
        body: JSON.stringify(form)
      });

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate("/admin");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">VENUE ADMINISTRATION</span>
        <h1>Admin Login</h1>
        <p>Sign in to manage tournament events and community links.</p>

        {error && <div className="auth-error">{error}</div>}

        <label htmlFor="admin-email">Email Address</label>
        <input
          id="admin-email"
          type="email"
          value={form.email}
          onChange={event => setForm({ ...form, email: event.target.value })}
          autoComplete="username"
          required
        />

        <label htmlFor="admin-password">Password</label>
        <input
          id="admin-password"
          type="password"
          value={form.password}
          onChange={event => setForm({ ...form, password: event.target.value })}
          autoComplete="current-password"
          required
        />

        <button className="auth-button" disabled={loading}>
          {loading ? "Signing in..." : "Sign in as admin"}
        </button>
        <div className="auth-footer">
          Need an admin account? <Link to="/admin/register">Sign up</Link>
        </div>
      </form>
    </main>
  );
}
