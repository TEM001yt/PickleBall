
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import { getStoredAccountType, getToken, useAuthChange } from "./utils/auth";

import Home from "./pages/Home.jsx";
import Courts from "./pages/Courts.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import AdminLogin from "./pages/AdminLogin.jsx";
import AdminRegister from "./pages/AdminRegister.jsx";
import Profile from "./pages/Profile.jsx";
import MyBookings from "./pages/MyBookings.jsx";
import BookCourt from "./pages/BookCourt.jsx";
import Payment from "./pages/Payment.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminEvents from "./pages/AdminEvents.jsx";
import AdminManageEvents from "./pages/AdminManageEvents.jsx";
import Events from "./pages/Events.jsx";
import AdminCommunity from "./pages/AdminCommunity.jsx";
import Community from "./pages/Community.jsx";
import Policies from "./pages/Policies.jsx";
import Information from "./pages/Information.jsx";
import Subscription from "./pages/Subscription.jsx";
import SubscriptionCheckout from "./pages/SubscriptionCheckout.jsx";
import Coaching from "./pages/Coaching.jsx";
import AdminCoaching from "./pages/AdminCoaching.jsx";
import MyMembership from "./pages/MyMembership.jsx";
import AdminSubscriptions from "./pages/AdminSubscriptions.jsx";
import CoachingBooking from "./pages/CoachingBooking";

import "./styles/App.css";

function RequireAdmin({ children }) {
  // Re-evaluate the guard if the session changes in another tab.
  useAuthChange();
  const token = getToken();

  if (!token || getStoredAccountType() !== "admin") {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}

function PlayerOnlyRoute({ children }) {
  // Re-evaluate the guard if the session changes in another tab.
  useAuthChange();
  const token = getToken();

  // Only admin sessions are bounced to the dashboard. Signed-in players
  // (judged by the token's accountType, not a possibly stale stored
  // user object) — and guests — render the page: BookCourt prompts
  // guests to log in when they confirm, keeping date/start in the URL.
  if (token && getStoredAccountType() === "admin") {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        {/* Public pages - admins can view these (no wrapper needed) */}
        <Route path="/" element={<Home />} />
        <Route path="/courts" element={<Courts />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/events" element={<Events />} />
        <Route path="/community" element={<Community />} />
        <Route path="/about/:section" element={<Information />} />
        <Route path="/policies/:section" element={<Policies />} />
        <Route path="/subscription" element={<Subscription />} />
        <Route path="/coaching" element={<Coaching />} />
        <Route
          path="/subscription/checkout"
          element={<PlayerOnlyRoute><SubscriptionCheckout /></PlayerOnlyRoute>}
        />
        <Route
          path="/my-membership"
          element={<PlayerOnlyRoute><MyMembership /></PlayerOnlyRoute>}
        />
        <Route path="/privacy-policy" element={<Policies forcedSection="privacy" />} />
        <Route path="/terms-of-service" element={<Policies forcedSection="terms" />} />
        <Route path="/payments" element={<Policies forcedSection="payments" />} />

        {/* Player-only routes - redirect admins to /admin */}
        <Route path="/profile" element={<PlayerOnlyRoute><Profile /></PlayerOnlyRoute>} />
        <Route path="/my-bookings" element={<PlayerOnlyRoute><MyBookings /></PlayerOnlyRoute>} />
        <Route
          path="/book/:courtId"
          element={<PlayerOnlyRoute><BookCourt /></PlayerOnlyRoute>}
        />
        <Route
          path="/payment"
          element={<PlayerOnlyRoute><Payment /></PlayerOnlyRoute>}
        />
        <Route
          path="/coaching/book"
          element={<CoachingBooking />}
        />

        {/* Admin routes */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/register" element={<AdminRegister />} />
        <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
        <Route path="/admin/events" element={<RequireAdmin><AdminEvents /></RequireAdmin>} />
        <Route path="/admin/manage-events" element={<RequireAdmin><AdminManageEvents /></RequireAdmin>} />
        <Route path="/admin/community" element={<RequireAdmin><AdminCommunity /></RequireAdmin>} />
        <Route path="/admin/subscriptions" element={<RequireAdmin><AdminSubscriptions /></RequireAdmin>} />
        <Route path="/admin/coaching" element={<RequireAdmin><AdminCoaching /></RequireAdmin>} />
      </Routes>
    </BrowserRouter>
  );
}
