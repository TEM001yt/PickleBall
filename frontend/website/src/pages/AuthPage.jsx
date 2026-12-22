import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../services/api";

const emptyForm = {
  name: "",
  email: "",
  phone: "",
  password: ""
};

export default function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isLogin = location.pathname !== "/register";
  const rawRedirect = searchParams.get("redirect") || "";
  const redirect = rawRedirect.startsWith("/") && !rawRedirect.startsWith("//") ? rawRedirect : null;
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setForm(emptyForm);
    setError("");
  }, [isLogin]);

  const buildAuthPath = (pathname) => {
    const params = new URLSearchParams();
    if (redirect) params.set("redirect", redirect);
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const handleModeChange = nextMode => {
    setError("");
    navigate(buildAuthPath(nextMode === "login" ? "/login" : "/register"));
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
    if (!isLogin && !/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a valid 10-digit Indian phone number.");
      return;
    }

    setLoading(true);
    try {
      let data;
      if (isLogin) {
        data = await apiRequest("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: form.email, password: form.password })
        });

        if (data.user.role === "admin") {
          setError("This is an admin account. Use the admin login.");
          return;
        }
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
      navigate(redirect || "/courts");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const heading = isLogin
    ? "Player login"
    : "Create player account";
  const buttonText = isLogin
    ? "Login ▸"
    : "Create Account ▸";
  const loadingText = isLogin
    ? "Signing in..."
    : "Creating account...";

  return (
    <main className="auth-container">
      <form className="auth-card" onSubmit={handleSubmit}>
        <span className="auth-eyebrow">PICKLEBALL ACCOUNTS</span>
        <div className="auth-switchers">
          <div className="auth-switcher-row">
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

        <h1>{heading}</h1>
        <p className="auth-intro">
          {isLogin
            ? "Sign in to continue to your account."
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

        {!isLogin && (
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
