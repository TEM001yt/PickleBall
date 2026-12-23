import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, UserRound, Sun, Moon } from "lucide-react";
import { useState, useEffect } from "react";
import { clearSession, getStoredAccountType, getStoredUser, getToken, useAuthChange } from "../utils/auth";
import logo from "../images/logo.jpg";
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
    const path = location.pathname;
    let title = "The Courtyard";

    if (path === "/admin" || path === "/admin/") title = "Admin Dashboard | The Courtyard";
    else if (path === "/admin/events") title = "Admin Events | The Courtyard";
    else if (path === "/admin/upcoming-events") title = "Admin Upcoming Events | The Courtyard";
    else if (path === "/admin/community") title = "Admin Community | The Courtyard";
    else if (path === "/admin/login") title = "Admin Login | The Courtyard";
    else if (path === "/admin/register") title = "Admin Register | The Courtyard";

    document.title = title;

    let favicon = document.querySelector('link[rel="icon"]');
    if (!favicon) {
      favicon = document.createElement("link");
      favicon.rel = "icon";
      document.head.appendChild(favicon);
    }
    favicon.type = "image/jpeg";
    favicon.href = logo;
  }, [location.pathname]);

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
  const user = getStoredUser();
  const isSignedIn = Boolean(getToken());
  const isAdminArea = location.pathname.startsWith("/admin");
  const isAdmin = isAdminArea && isSignedIn && getStoredAccountType() === "admin";
  const closeMenu = () => setMenuOpen(false);
  const logout = () => { clearSession(); closeMenu(); navigate("/"); window.location.reload(); };
  const brandDestination = isAdmin ? "/admin" : isAdminArea ? "/admin/login" : "/";
  const toggleTheme = () => setTheme(prev => prev === "dark" ? "light" : "dark");
  return (
    <header className="navbar">
      <Link to={brandDestination} className="brand" onClick={closeMenu}>
        <img className="brand-logo" src={logo} alt="" />
        thecourtyard<span className="brand-dot">.</span>
        {isAdminArea && <span className="brand-admin">Admin</span>}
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
        <nav className="nav-links">
          {isAdmin ? (
            <>
              <NavLink to="/admin" end onClick={closeMenu}>Dashboard</NavLink>
              <NavLink to="/admin/events" onClick={closeMenu}>Events</NavLink>
              <NavLink to="/admin/upcoming-events" onClick={closeMenu}>Upcoming Events</NavLink>
              <NavLink to="/admin/community" onClick={closeMenu}>Community</NavLink>
            </>
          ) : isAdminArea ? null : (
            <>
              <NavLink to="/" onClick={closeMenu}>Home</NavLink>
              <NavLink to={isSignedIn ? "/courts" : "/login"} onClick={closeMenu}>Book a Court</NavLink>
              {user && <NavLink to="/my-bookings" onClick={closeMenu}>My Bookings</NavLink>}
              <NavLink to="/events" onClick={closeMenu}>Events</NavLink>
              <NavLink to="/community" onClick={closeMenu}>Community</NavLink>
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
            <>
              <Link to="/profile" className="login-link">{user.name || "Account"}</Link>
              <button className="nav-logout" onClick={logout}>Logout</button>
            </>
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
