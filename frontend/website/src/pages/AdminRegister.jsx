import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

export default function AdminRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await apiRequest("/api/admin/register", {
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
        <h1>Create admin account</h1>
        <p>Create an admin account to manage tournament events and community links.</p>

        {error && <div className="auth-error">{error}</div>}

        <label htmlFor="admin-name">Name</label>
        <input
          id="admin-name"
          type="text"
          value={form.name}
          onChange={event => setForm({ ...form, name: event.target.value })}
          autoComplete="name"
          required
        />

        <label htmlFor="admin-register-email">Email Address</label>
        <input
          id="admin-register-email"
          type="email"
          value={form.email}
          onChange={event => setForm({ ...form, email: event.target.value })}
          autoComplete="email"
          required
        />

        <label htmlFor="admin-register-password">Password</label>
        <input
          id="admin-register-password"
          type="password"
          minLength={6}
          value={form.password}
          onChange={event => setForm({ ...form, password: event.target.value })}
          autoComplete="new-password"
          required
        />

        <button className="auth-button" disabled={loading}>
          {loading ? "Creating account..." : "Create admin account"}
        </button>

        <div className="auth-footer">
          Already have an admin account? <Link to="/admin/login">Admin Login</Link>
        </div>
      </form>
    </main>
  );
}
