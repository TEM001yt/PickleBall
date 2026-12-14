import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

export default function AdminRegister() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    inviteCode: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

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
          name="name"
          type="text"
          value={form.name}
          onChange={handleChange}
          autoComplete="name"
          required
        />

        <label htmlFor="admin-register-email">Email Address</label>
        <input
          id="admin-register-email"
          name="email"
          type="email"
          value={form.email}
          onChange={handleChange}
          autoComplete="email"
          required
        />

        <label htmlFor="admin-register-password">Password</label>
        <input
          id="admin-register-password"
          name="password"
          type="password"
          minLength={6}
          value={form.password}
          onChange={handleChange}
          autoComplete="new-password"
          required
        />

        <label htmlFor="admin-invite-code">Admin Invite Code</label>
        <input
          id="admin-invite-code"
          name="inviteCode"
          type="password"
          value={form.inviteCode}
          onChange={handleChange}
          autoComplete="off"
          placeholder="Enter admin invite code"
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
