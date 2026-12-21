import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../services/api";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: "",
  inviteCode: ""
};

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const role = searchParams.get("role") === "admin" || searchParams.get("admin") === "true"
    ? "admin"
    : "player";
  const isLogin = location.pathname !== "/register";
  const rawRedirect = searchParams.get("redirect") || "";
  const redirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : null;
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setForm(emptyForm);
    setError("");
  }, [isLogin, role]);

  const buildAuthPath = (pathname, nextRole) => {
    const params = new URLSearchParams();
    if (nextRole === "admin") params.set("role", "admin");
    if (redirect) params.set("redirect", redirect);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const handleRoleChange = nextRole => {
    setError("");
    navigate(buildAuthPath(location.pathname, nextRole), { replace: true });
  };

  const handleModeChange = nextMode => {
    setError("");
    navigate(buildAuthPath(nextMode === "login" ? "/login" : "/register", role));
  };

  const handleChange = event => {
    const { name, value } = event.target;
    setForm(current => ({
      ...current,
      [name]: name === "phone" ? value.replace(/\D/g, "").slice(0, 10) : value
    }));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError("");

    const phone = form.phone.replace(/\D/g, "");
    if (!isLogin && role === "player" && !/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a valid 10-digit Indian phone number.");
      return;
    }

    setLoading(true);
    try {
      let data;
      if (isLogin) {
        data = await apiRequest(role === "admin" ? "/api/admin/login" : "/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.email, password: form.password })
        });

        if (role === "player" && data.user.role === "admin") {
          setError("This is an admin account. Switch to Admin to sign in.");
          return;
        }
      } else if (role === "admin") {
        data = await apiRequest("/api/admin/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            inviteCode: form.inviteCode
          })
        });
      } else {
        data = await apiRequest("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            phone,
            password: form.password
          })
        });
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      navigate(role === "admin" ? "/admin" : redirect || "/courts");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const heading = isLogin
    ? `${role === "admin" ? "Admin" : "Player"} login`
    : `Create ${role === "admin" ? "admin" : "player"} account`;
  const buttonText = isLogin
    ? "Login ▸"
    : role === "admin"
      ? "Create Admin Account ▸"
      : "Create Account ▸";
  const loadingText = isLogin
    ? "Signing in..."
    : role === "admin"
      ? "Creating admin account..."
      : "Creating account...";

  return (
    <main className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="auth-switchers">
          <div className="auth-switcher-row">
            <span className="auth-switcher-label">Role</span>
            <div className="auth-segment-track" role="group" aria-label="Account role">
              {["player", "admin"].map(option => (
                <button
                  key={option}
                  type="button"
                  className={`auth-segment${role === option ? " is-active" : ""}`}
                  aria-pressed={role === option}
                  disabled={loading}
                  onClick={() => handleRoleChange(option)}
                >
                  {option === "player" ? "Player" : "Admin"}
                </button>
              ))}
            </div>
          </div>
          <div className="auth-switcher-row">
            <span className="auth-switcher-label">Mode</span>
            <div className="auth-segment-track" role="group" aria-label="Login or sign up">
              {[
                { mode: "login", label: "Login" },
                { mode: "signup", label: "Sign up" }
              ].map(option => (
                <button
                  key={option.mode}
                  type="button"
                  className={`auth-segment${(isLogin ? "login" : "signup") === option.mode ? " is-active" : ""}`}
                  aria-pressed={(isLogin ? "login" : "signup") === option.mode}
                  disabled={loading}
                  onClick={() => handleModeChange(option.mode)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <span className="auth-eyebrow">{role === "admin" ? "VENUE ADMINISTRATION" : "PICKLEBALL ACCOUNTS"}</span>
        <h1>{heading}</h1>
        <p className="auth-intro">
          {isLogin
            ? "Sign in to continue to your account."
            : role === "admin"
              ? "Create an administrator account with your invite code."
              : "Create an account to book courts and manage your games."}
        </p>

        {error && <div className="auth-error" role="alert">{error}</div>}

        {!isLogin && (
          <>
            <label htmlFor="auth-name">Full Name</label>
            <input
              id="auth-name"
              name="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              required
            />
          </>
        )}

        <label htmlFor="auth-email">Email address</label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          required
        />

        {!isLogin && role === "player" && (
          <>
            <label htmlFor="auth-phone">Phone Number</label>
            <input
              id="auth-phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={form.phone}
              onChange={handleChange}
              required
            />
          </>
        )}

        {!isLogin && role === "admin" && (
          <>
            <label htmlFor="auth-invite-code">Admin Invite Code</label>
            <input
              id="auth-invite-code"
              name="inviteCode"
              type="password"
              autoComplete="off"
              value={form.inviteCode}
              onChange={handleChange}
              required
            />
          </>
        )}

        <label htmlFor="auth-password">Password</label>
        <input
          id="auth-password"
          name="password"
          type="password"
          autoComplete={isLogin ? "current-password" : "new-password"}
          minLength={isLogin ? undefined : 6}
          value={form.password}
          onChange={handleChange}
          required
        />

        <button className="auth-button" disabled={loading}>
          {loading ? loadingText : buttonText}
        </button>
      </form>
    </main>
  );
}
