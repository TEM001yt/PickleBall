
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";

import Navbar from "./components/Navbar";

import Home from "./pages/Home.jsx";
import Courts from "./pages/Courts.jsx";
import Login from "./pages/Login.jsx";
import AdminLogin from "./pages/AdminLogin.jsx";
import AdminRegister from "./pages/AdminRegister.jsx";
import Register from "./pages/Register.jsx";
import Profile from "./pages/Profile.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import BookCourt from "./pages/BookCourt.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminEvents from "./pages/AdminEvents.jsx";
import AdminUpcomingEvents from "./pages/AdminUpcomingEvents.jsx";
import Events from "./pages/Events.jsx";
import AdminCommunity from "./pages/AdminCommunity.jsx";
import Community from "./pages/Community.jsx";

import "./styles/App.css";

function RequireAdmin({ children }) {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const token = localStorage.getItem("token");

  if (!token || user?.role !== "admin") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return children;
}

function PlayerWebsiteRoute({ children }) {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const token = localStorage.getItem("token");

  if (token && user?.role === "admin") {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<PlayerWebsiteRoute><Home /></PlayerWebsiteRoute>} />
        <Route path="/courts" element={<PlayerWebsiteRoute><Courts /></PlayerWebsiteRoute>} />
        <Route path="/login" element={<PlayerWebsiteRoute><Login /></PlayerWebsiteRoute>} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/register" element={<AdminRegister />} />
        <Route path="/register" element={<PlayerWebsiteRoute><Register /></PlayerWebsiteRoute>} />
        <Route path="/profile" element={<PlayerWebsiteRoute><Profile /></PlayerWebsiteRoute>} />
        <Route path="/my-bookings" element={<PlayerWebsiteRoute><MyBookings /></PlayerWebsiteRoute>} />
        <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />

        <Route
          path="/book/:courtId"
          element={<PlayerWebsiteRoute><BookCourt /></PlayerWebsiteRoute>}
        />

        <Route path="/events" element={<PlayerWebsiteRoute><Events /></PlayerWebsiteRoute>} />
        <Route path="/admin/events" element={<RequireAdmin><AdminEvents /></RequireAdmin>} />
        <Route path="/admin/upcoming-events" element={<RequireAdmin><AdminUpcomingEvents /></RequireAdmin>} />
        <Route path="/community" element={<PlayerWebsiteRoute><Community /></PlayerWebsiteRoute>} />
        <Route path="/admin/community" element={<RequireAdmin><AdminCommunity /></RequireAdmin>} />
      </Routes>
    </BrowserRouter>
  );
}
