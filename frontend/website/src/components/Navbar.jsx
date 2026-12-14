import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, UserRound } from "lucide-react";
import { useState } from "react";
import { clearSession, getStoredUser, useAuthChange } from "../utils/auth";
export default function Navbar() {
  // Re-render when login/logout/role changes happen in another tab.
  useAuthChange();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const user = getStoredUser();
  const isSignedIn = Boolean(localStorage.getItem("token"));
  const isAdminArea = location.pathname.startsWith("/admin");
  const isAdmin = isSignedIn && user?.role === "admin";
  const closeMenu = () => setMenuOpen(false);
  const logout = () => { clearSession(); closeMenu(); navigate("/"); window.location.reload(); };
  const brandDestination = isAdmin ? "/admin" : isAdminArea ? "/admin/login" : "/";
  return <header className="navbar"><Link to={brandDestination} className="brand" onClick={closeMenu}><span className="brand-icon">P</span>PICKLEBALL<span className="brand-dot">.</span></Link>
    <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">{menuOpen ? <X /> : <Menu />}</button>
    <nav className={menuOpen ? "nav-links open" : "nav-links"}>{isAdmin ? <><NavLink to="/admin" end onClick={closeMenu}>Dashboard</NavLink><NavLink to="/admin/events" onClick={closeMenu}>Events</NavLink><NavLink to="/admin/upcoming-events" onClick={closeMenu}>Upcoming Events</NavLink><NavLink to="/admin/community" onClick={closeMenu}>Community</NavLink></> : isAdminArea ? null : <><NavLink to="/" onClick={closeMenu}>Home</NavLink><NavLink to={isSignedIn ? "/courts" : "/login"} onClick={closeMenu}>Book a Court</NavLink>{user && <NavLink to="/my-bookings" onClick={closeMenu}>My Bookings</NavLink>}<NavLink to="/events" onClick={closeMenu}>Events</NavLink><NavLink to="/community" onClick={closeMenu}>Community</NavLink></>}</nav>
    <div className="nav-actions">{isAdmin ? <button className="nav-logout" onClick={logout}>Logout</button> : isAdminArea ? location.pathname === "/admin/register" ? <Link to="/admin/login" className="login-link">Admin Login</Link> : null : user ? <><Link to="/profile" className="login-link">{user.name || "Account"}</Link><button className="nav-logout" onClick={logout}>Logout</button></> : <><Link to="/login" className="login-link">Login</Link><Link to="/register" className="nav-register"><UserRound size={17}/>Join Now</Link></>}</div>
  </header>;
}
