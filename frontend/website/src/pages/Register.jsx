
import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../services/api";

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAdminMode = searchParams.get("admin") === "true";
  // Return-to-booking support (mirrors Login) so a guest who started a
  // booking isn't dumped on /courts after creating an account.
  const rawRedirect = searchParams.get("redirect") || "";
  const redirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : null;

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    adminInviteCode: ""
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Reset form when switching between modes
  useEffect(() => {
    setForm({ name: "", email: "", password: "", adminInviteCode: "" });
    setError("");
  }, [isAdminMode]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let data;
      if (isAdminMode) {
        // Admin registration - requires invite code
        if (!form.adminInviteCode) {
          throw new Error("Admin invite code is required");
        }
        data = await apiRequest("/api/admin/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            inviteCode: form.adminInviteCode
          })
        });
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        navigate("/admin");
      } else {
        // Regular customer registration
        data = await apiRequest("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password
          })
        });

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        navigate(redirect || "/courts");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">
          {isAdminMode ? "VENUE ADMINISTRATION" : "JOIN THE COMMUNITY"}
        </span>

        <h1>{isAdminMode ? "Create admin account" : "Create Account"}</h1>

        <p>
          {isAdminMode
            ? "Create an admin account to manage tournament events and community links."
            : "Start your pickleball journey today."}
        </p>

        {error && <div className="auth-error">{error}</div>}

        <label htmlFor="reg-name">Full Name</label>
        <input
          id="reg-name"
          type="text"
          name="name"
          placeholder="Enter your name"
          value={form.name}
          onChange={handleChange}
          required
          autoComplete="name"
        />

        <label htmlFor="reg-email">Email Address</label>
        <input
          id="reg-email"
          type="email"
          name="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={handleChange}
          required
          autoComplete="email"
        />

        <label htmlFor="reg-password">Password</label>
        <input
          id="reg-password"
          type="password"
          name="password"
          placeholder="Minimum 6 characters"
          value={form.password}
          onChange={handleChange}
          minLength={6}
          required
          autoComplete="new-password"
        />

        {isAdminMode && (
          <>
            <label htmlFor="reg-invite-code">Admin Invite Code</label>
            <input
              id="reg-invite-code"
              type="password"
              name="adminInviteCode"
              placeholder="Enter admin invite code"
              value={form.adminInviteCode}
              onChange={handleChange}
              required
              autoComplete="off"
            />
          </>
        )}

        <button className="auth-button" disabled={loading}>
          {loading
            ? "Creating Account..."
            : isAdminMode
            ? "Create admin account"
            : "Create Account"}
        </button>

        <div className="auth-footer">
          {isAdminMode ? (
            <>
              <Link to="/admin/login">Already have an admin account? Admin Login</Link>
            </>
          ) : (
            <>
              Already have an account? <Link to="/login">Login</Link>
              <br />
              <Link to="/register?admin=true" className="admin-link">
                Staff / Admin Registration
              </Link>
            </>
          )}
        </div>
      </form>
    </main>
  );
}
