import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, UserRound, Sun, Moon } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { clearSession, getStoredAccountType, getStoredUser, getToken, useAuthChange } from "../utils/auth";
import logo from "../images/rounded_corner_logo.png";
export default function Navbar() {
  // Re-render when login/logout/role changes happen in another tab.
  useAuthChange();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("theme");
      if (stored) return stored;
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);
  const [pill, setPill] = useState({ left: 0, width: 0, height: 0, opacity: 0 });
  const user = getStoredUser();
  const isSignedIn = Boolean(getToken());
  const avatarSrc = user?.profilePic || user?.avatar || user?.picture || user?.image;
  const initial = (user?.name || "A").charAt(0).toUpperCase();
  const isAdminArea = location.pathname.startsWith("/admin");
  const isAdmin = isAdminArea && isSignedIn && getStoredAccountType() === "admin";
  const closeMenu = () => setMenuOpen(false);
  const logout = () => { clearSession(); closeMenu(); navigate("/"); window.location.reload(); };
  const brandDestination = isAdmin ? "/admin" : isAdminArea ? "/admin/login" : "/";
  const toggleTheme = () => setTheme(prev => prev === "dark" ? "light" : "dark");

  useEffect(() => {
    const updatePill = () => {
      const nav = navRef.current;
      if (!nav) return;
      const active = nav.querySelector("a.active, [aria-current='page']");
      if (!active || location.pathname === "/") {
        setPill((p) => ({ ...p, opacity: 0 }));
        return;
      }
      setPill({
        left: active.offsetLeft - 4,
        width: active.offsetWidth + 8,
        height: active.offsetHeight + 4,
        opacity: 1,
      });
    };
    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [location.pathname]);
  return (
    <header className="navbar" style={{ borderRadius: '20px 20px 0 0', overflow: 'hidden' }}>
      <Link to={brandDestination} className="brand" onClick={closeMenu}>
        <img className="brand-logo" src={logo} alt="" />
        <span className="brand-wordmark">thecourtyard</span><span className="brand-dot"></span>
      </Link>

      <button
        className="menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X /> : <Menu />}
      </button>

      <div className={menuOpen ? "mobile-menu open" : "mobile-menu"}>
        <nav className="nav-links" ref={navRef} style={{ position: "relative" }}>
          <span
            className="nav-sliding-pill"
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "50%",
              transform: "translateY(-50%)",
              left: pill.left,
              width: pill.width,
              height: pill.height,
              borderRadius: "9999px",
              pointerEvents: "none",
              opacity: pill.opacity,
              transition:
                "left 0.32s cubic-bezier(0.22, 1, 0.36, 1), width 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease",
            }}
          />
          {isAdmin ? (
            <>
              <NavLink to="/admin" end onClick={closeMenu}>Dashboard</NavLink>
              <NavLink to="/admin/events" onClick={closeMenu}>Events</NavLink>
              <NavLink to="/admin/manage-events" onClick={closeMenu}>Manage Events</NavLink>
              <NavLink to="/admin/community" onClick={closeMenu}>Community</NavLink>
              <NavLink to="/admin/subscriptions" onClick={closeMenu}>Subscriptions</NavLink>
              <NavLink to="/admin/coaching" onClick={closeMenu}>Coaching</NavLink>
            </>
          ) : isAdminArea ? null : (
            <>
              <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
              <NavLink to={isSignedIn ? "/courts" : "/login"} onClick={closeMenu}>Book a Court</NavLink>
              <NavLink to="/coaching" onClick={closeMenu}>Coaching</NavLink>
              <NavLink to="/subscription" onClick={closeMenu}>Subscription</NavLink>
              <NavLink to="/events" onClick={closeMenu}>Events</NavLink>
              <NavLink to="/community" onClick={closeMenu}>Community</NavLink>
              {user && <NavLink to="/my-bookings" onClick={closeMenu}>My Bookings</NavLink>}
              {user && <NavLink to="/my-membership" onClick={closeMenu}>My Membership</NavLink>}
            </>
          )}
        </nav>

        <div className="nav-actions">
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {isAdmin ? (
            <button className="nav-logout" onClick={logout}>Logout</button>
          ) : isAdminArea ? (
            location.pathname === "/admin/register" ? (
              <Link to="/admin/login" className="login-link">Admin Login</Link>
            ) : null
          ) : user ? (
            <Link to="/profile" className="login-link" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 36, height: 36, borderRadius: "9999px", border: "1.5px solid #D4FF59", overflow: "hidden", background: "rgba(212,255,89,0.12)", color: "#D4FF59", fontWeight: 900, textDecoration: "none" }}>
              {avatarSrc ? <img src={avatarSrc} alt={user?.name || "Account"} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initial}
            </Link>
          ) : (
            <Link to="/register" className="nav-register">
              <UserRound size={17} />Join Now
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
