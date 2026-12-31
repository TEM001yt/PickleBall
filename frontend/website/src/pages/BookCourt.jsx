import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { apiRequest } from "../services/api";
import { formatTime12h, getOperatingHours } from "../utils/timeFormat";
import { getStoredAccountType, getStoredUser, getToken } from "../utils/auth";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const pad = n => String(n).padStart(2, "0");
const toISODate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDaysISO = (iso, days) => {
  const [y, m, d] = iso.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + days));
};
// "2026-12-16" -> "Wed, 16 Dec" (parsed in local time to avoid TZ shift)
const prettyDay = iso => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
};

const HOURLY_RATE = 600; // fallback only; each court now carries its own rate
const MAX_PLAYERS = 4;
const MAX_DURATION = 4;
const { close: CLOSE_HOUR } = getOperatingHours(); // "23:00" — last slot ends 11:00 PM
const closingHour = Number(CLOSE_HOUR.slice(0, 2));
// "2026-12-14" -> "Mon, 14 Dec 2026" (parsed in local time to avoid TZ shift)
const formatBookingDate = (isoDate) => {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Accepts "5:00" or "05:00" from the URL and returns canonical "HH:00";
// anything else (garbage, odd minutes) yields "" so no slot is preselected.
const normalizeStartParam = (raw) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec((raw || "").trim());
  if (!match) return "";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
};

// A slot that has already started (today) counts as unavailable even if
// the backend still reports it as "available".
const isPastSlot = (selectedDate, slotStartTime) => {
  if (selectedDate !== today()) return false;
  const now = new Date();
  const [h, m] = slotStartTime.split(":").map(Number);
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
};

const isWeekdayCoachingTime = (selectedDate, startTime, endTime) => {
  if (!selectedDate || !startTime || !endTime) return false;
  const toMinutes = time => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  return toMinutes(startTime) < 18 * 60 && toMinutes(endTime) > 17 * 60;
};

// Loads the Razorpay Checkout script once and resolves when ready.
const loadRazorpayCheckout = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Razorpay checkout")),
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay checkout"));
    document.body.appendChild(script);
  });

export default function BookCourt() {
  const { courtId: routeCourtId } = useParams();
  const [selectedCourtId, setSelectedCourtId] = useState(routeCourtId);
  const [allCourts, setAllCourts] = useState([]);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [date, setDate] = useState(params.get("date") || today());
  const [startTime, setStartTime] = useState(
    normalizeStartParam(params.get("start")),
  );
  const [duration, setDuration] = useState(1);
  const [playerCount, setPlayerCount] = useState(1);
  const [bookWholeCourt, setBookWholeCourt] = useState(false);
  const [court, setCourt] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [phone, setPhone] = useState(() => getStoredUser()?.phone || "");
  const [membership, setMembership] = useState(null);
  const [allDatesAvailability, setAllDatesAvailability] = useState({});
  const datePillsRef = useRef(null);
  const slidingIndicatorRef = useRef(null);

  const quickDays = useMemo(() => [0, 1, 2, 3, 4, 5].map(n => addDaysISO(today(), n)), []);

  useEffect(() => {
    if (!getToken()) return;
    apiRequest("/api/subscriptions/my-subscription")
      .then(data => setMembership(data.subscription))
      .catch(() => setMembership(null));
  }, []);

  // If the router pushes a new ?start= on this same mounted page
  // (e.g. navigating back from /courts), honor it instead of stale state.
  useEffect(() => {
    const next = normalizeStartParam(params.get("start"));
    if (next) {
      setStartTime(next);
      setBookWholeCourt(false);
    }
  }, [params]);

  useEffect(() => {
    let alive = true;
    const loadAvailability = () => {
      apiRequest(
        `/api/bookings/availability?bookingDate=${date}&_=${Date.now()}`,
      )
        .then((data) => {
          if (!alive) return;
          const courts = data.courts || [];
          setAllCourts(courts);
          const selected = courts.find(
            (item) => item.court._id === selectedCourtId,
          );
          setCourt(selected || null);
        })
        .catch((err) => {
          if (alive) setError(err.message);
        });
    };

    loadAvailability();
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadAvailability();
    }, 10000);
    const refreshOnVisibility = () => {
      if (document.visibilityState === "visible") loadAvailability();
    };
    window.addEventListener("focus", refreshOnVisibility);
    document.addEventListener("visibilitychange", refreshOnVisibility);
    const refreshOnAvailabilityUpdate = (event) => {
      if (event.key === "availabilityUpdated") loadAvailability();
    };
    window.addEventListener("storage", refreshOnAvailabilityUpdate);
    return () => {
      alive = false;
      window.clearInterval(refreshInterval);
      window.removeEventListener("focus", refreshOnVisibility);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
      window.removeEventListener("storage", refreshOnAvailabilityUpdate);
    };
  }, [date, routeCourtId]);

  // Load availability for all quickDays to show availability on date pills
  useEffect(() => {
    let alive = true;
    const loadAllDatesAvailability = async () => {
      try {
        const results = {};
        for (const day of quickDays) {
          if (!alive) break;
          const data = await apiRequest(`/api/bookings/availability?bookingDate=${day}&_=${Date.now()}`);
          const courtsData = data.courts || [];
          let hasAvailable = false;
          let isFullDayTournament = false;

          for (const courtItem of courtsData) {
            for (const slot of courtItem.slots || []) {
              if (slot.blockedReason && /tournament/i.test(slot.blockedReason)) {
                isFullDayTournament = true;
              }
              if (slot.status === "available") {
                if (day === today()) {
                  const [h, m] = slot.startTime.split(":").map(Number);
                  const now = new Date();
                  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) {
                    hasAvailable = true;
                    break;
                  }
                } else {
                  hasAvailable = true;
                  break;
                }
              }
            }
            if (hasAvailable) break;
          }

          results[day] = {
            hasAvailable,
            isFullDayTournament,
            courts: courtsData
          };
        }
        if (alive) setAllDatesAvailability(results);
      } catch (err) {
        console.error("Failed to load all dates availability:", err);
      }
    };

    loadAllDatesAvailability();

    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") loadAllDatesAvailability();
    }, 30000);

    return () => {
      alive = false;
      window.clearInterval(refreshInterval);
    };
  }, [quickDays]);

  // Sliding indicator logic
  const updateSlidingIndicator = useCallback(() => {
    const container = datePillsRef.current;
    const indicator = slidingIndicatorRef.current;
    if (!container || !indicator) return;

    const activePill = container.querySelector('.date-pill.active');
    if (!activePill) return;

    const containerRect = container.getBoundingClientRect();
    const pillRect = activePill.getBoundingClientRect();

    indicator.style.left = `${pillRect.left - containerRect.left}px`;
    indicator.style.width = `${pillRect.width}px`;
  }, []);

  // Update sliding indicator on date change and resize
  useEffect(() => {
    updateSlidingIndicator();
    window.addEventListener('resize', updateSlidingIndicator);
    return () => window.removeEventListener('resize', updateSlidingIndicator);
  }, [date, updateSlidingIndicator]);

  // Keep the URL-param preselection honest: once availability loads,
  // clear an invalid start (e.g. ?start=05:00 when that slot just filled
  // or has already passed today) instead of leaving a ghost selection,
  // and make sure the loaded slot itself is selectable even if a
  // concurrent fetch marked it unavailable in the meantime. Valid
  // preselections (the normal /courts click-through) are untouched.
  useEffect(() => {
    if (!court) return;
    if (startTime) {
      const slot = court.slots.find((s) => s.startTime === startTime);
      if (!slot || slot.status !== "available" || isPastSlot(date, startTime)) {
        setStartTime("");
      }
      return;
    }
    const firstAvailable = (court.slots || []).find(
      (s) => s.status === "available" && !isPastSlot(date, s.startTime),
    );
    if (firstAvailable) setStartTime(firstAvailable.startTime);
  }, [court, startTime, date]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!getToken())
      return navigate(
        `/login?redirect=${encodeURIComponent(`/book/${routeCourtId}?date=${date}&start=${startTime}`)}`,
      );
    if (getStoredAccountType() === "admin")
      return setError("Admin accounts cannot make player bookings.");
    const selectedEndTime = startTime === ""
      ? ""
      : `${String(startHour + Number(duration)).padStart(2, "0")}:00`;
    const selectedCourtName = court?.court?.name || "";
    if (/^court\s*1$/i.test(selectedCourtName.trim()) &&
      isWeekdayCoachingTime(date, startTime, selectedEndTime))
      return setError("Coaching is scheduled from 5:00 PM to 6:00 PM every day. Please choose another time.");
    if (!isAvailable)
      return setError(
        "That time is no longer available. Please choose another court or time.",
      );
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length !== 10)
      return setError("Enter a valid 10-digit Indian phone number.");

    const membershipActive = membership?.membershipStatus === "active" &&
      membership?.paymentStatus === "SUCCESS" &&
      membership?.expiryDate &&
      new Date(membership.expiryDate) > new Date() &&
      (membership.planType !== "student" || membership.verificationStatus === "approved");
    if (membershipActive) {
      if (duration !== 1) return setError("Membership reservations use one-hour court slots.");
      if (Number(membership.remainingHours) < 1) return setError("You do not have enough remaining membership hours.");
      const confirmed = window.confirm(
        `Confirm membership reservation?\n\nCourt: ${court?.court?.name}\nDate: ${formatBookingDate(date)}\nTime: ${formatTime12h(startTime)} – ${formatTime12h(endTime)}\nMembership: ${membership.planType}\nRemaining before booking: ${membership.remainingHours} hour(s)\nRemaining after booking: ${Number(membership.remainingHours) - 1} hour(s)\nBooking charge: ₹0 (covered by membership)`
      );
      if (!confirmed) return;
      setSubmitting(true);
      try {
        const data = await apiRequest("/api/bookings/subscription/reserve", {
          method: "POST",
          body: JSON.stringify({
            routeCourtId,
            bookingDate: date,
            startTime,
            phone: phoneDigits
          })
        });
        navigate("/my-bookings", { state: { successMessage: data.message } });
      } catch (reservationError) {
        setError(reservationError.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const order = await apiRequest("/api/bookings/razorpay/order", {
        method: "POST",
        body: JSON.stringify({
          routeCourtId,
          bookingDate: date,
          startTime,
          durationHours: Number(duration),
          playerCount: Number(playerCount),
          bookWholeCourt,
          phone: phoneDigits,
        })
      });

      if (order.paymentMode === "mock") {
        // For mock mode, immediately verify the booking
        const data = await apiRequest("/api/bookings", {
          method: "POST",
          body: JSON.stringify({
            bookingId: order.bookingId,
          })
        });
        return navigate("/my-bookings", { state: { successMessage: data.message } });
      }

      await loadRazorpayCheckout();
      const user = getStoredUser();
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "The Courtyard",
        description: `${court?.court?.name || ""} court booking`,
        order_id: order.orderId,
        prefill: { name: user?.name || "", email: user?.email || "", contact: phoneDigits },
        theme: { color: "#17752F" },
        handler: async (payment) => {
          try {
            const data = await apiRequest("/api/bookings", {
              method: "POST",
              body: JSON.stringify({
                bookingId: order.bookingId,
                razorpayOrderId: payment.razorpay_order_id || order.orderId,
                razorpayPaymentId: payment.razorpay_payment_id,
                razorpaySignature: payment.razorpay_signature
              })
            });
            navigate("/my-bookings", { state: { successMessage: data.message } });
          } catch (bookingError) {
            setError(`Payment received but booking could not be confirmed. ${bookingError.message}`);
          }
        },
        modal: { ondismiss: () => setSubmitting(false) }
      });
      checkout.on("payment.failed", (response) => {
        setError(`Payment failed${response.error?.description ? `: ${response.error.description}` : ""}. Please try again.`);
        setSubmitting(false);
      });
      checkout.open();
    } catch (err) {
      setError(err.message || "Unable to start payment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const slotByTime = useMemo(() => {
    const map = new Map();
    (court?.slots || []).forEach((slot) => map.set(slot.startTime, slot));
    return map;
  }, [court]);

  const startHour = startTime ? Number(startTime.slice(0, 2)) : null;

  const slots = useMemo(() => {
    if (!court || !startTime) return [];
    return Array.from(
      { length: Number(duration) },
      (_, i) => `${String(startHour + i).padStart(2, "0")}:00`,
    );
  }, [court, startTime, duration, startHour]);

  const selectedSlots = slots.map((time) => slotByTime.get(time));
  const selectedSlotSet = new Set(slots);
  const courtId = selectedCourtId;
  const displayCourt = allCourts.find((c) => (c?._id || c?.court?._id) === courtId) || court;
  const activeCourt = displayCourt || court;
  const courtName = activeCourt?.court?.name || activeCourt?.name || "";
  const selectedEndTime =
    startTime === ""
      ? ""
      : `${String(startHour + Number(duration)).padStart(2, "0")}:00`;
  const coachingRestricted =
    /^court\s*1$/i.test(courtName.trim()) &&
    isWeekdayCoachingTime(date, startTime, selectedEndTime);
  const canBookWholeCourt =
    selectedSlots.length > 0 &&
    selectedSlots.every(
      (slot) =>
        slot?.status === "available" &&
        !isPastSlot(date, slot.startTime) &&
        slot.remainingCapacity === MAX_PLAYERS,
    );
  const isAvailable =
    startTime !== "" &&
    slots.length > 0 &&
    !coachingRestricted &&
    selectedSlots.every(
      (slot) =>
        slot?.status === "available" &&
        !isPastSlot(date, slot.startTime) &&
        slot.remainingCapacity >= playerCount &&
        (!bookWholeCourt || slot.remainingCapacity === MAX_PLAYERS),
    );
  const availablePlayers = selectedSlots.length
    ? Math.min(...selectedSlots.map((slot) => slot?.remainingCapacity || 0))
    : MAX_PLAYERS;

  // Largest duration (1–4h) that (a) ends by the 11 PM close and
  // (b) fits in consecutive available, non-past slots. 0 = not bookable.
  const maxDuration = useMemo(() => {
    if (!court || startTime === "") return 0;
    let allowed = 0;
    for (let hours = 1; hours <= MAX_DURATION; hours++) {
      if (startHour + hours > closingHour) break;
      const candidate = `${String(startHour + hours - 1).padStart(2, "0")}:00`;
      const slot = slotByTime.get(candidate);
      if (
        !slot ||
        slot.status !== "available" ||
        isPastSlot(date, candidate) ||
        (bookWholeCourt && slot.remainingCapacity !== MAX_PLAYERS)
      )
        break;
      allowed = hours;
    }
    return allowed;
  }, [court, startTime, startHour, slotByTime, date, bookWholeCourt]);

  // If the chosen duration no longer fits (start changed, a slot in the
  // block just filled, or it would run past closing), clamp it down.
  useEffect(() => {
    if (startTime && maxDuration > 0 && duration > maxDuration)
      setDuration(maxDuration);
  }, [startTime, maxDuration, duration]);

  const hourlyRate = Number(activeCourt?.court?.hourlyRate || activeCourt?.hourlyRate) || HOURLY_RATE;
  const courtTotal = startTime === "" ? 0 : Number(duration) * hourlyRate;
  const total = bookWholeCourt
    ? selectedSlots.reduce(
        (amount, slot) => amount + (slot ? hourlyRate : 0),
        0,
      )
    : selectedSlots.reduce((amount, slot) => {
        if (!slot) return amount;
        const alreadyBooked = MAX_PLAYERS - slot.remainingCapacity;
        return (
          amount + (hourlyRate * playerCount) / (alreadyBooked + playerCount)
        );
      }, 0);
  useEffect(() => {
    if (availablePlayers > 0 && playerCount > availablePlayers)
      setPlayerCount(availablePlayers);
  }, [availablePlayers, playerCount]);

  if (!court)
    return (
      <main className="page-container">
        <h1 className="page-title">BOOK A PICKLEBALL COURT</h1>
        <section className="skeleton-card" style={{ padding: 20 }}>
          <div className="skeleton-row skeleton-row-first" style={{ width: "70%" }} />
          <div className="skeleton-row skeleton-row-mid" style={{ width: "50%" }} />
          <div className="skeleton-row skeleton-row-last" style={{ width: "30%" }} />
        </section>
        <button className="primary-button" onClick={() => navigate("/courts")}>
          Back to all courts
        </button>
      </main>
    );

  const endTime =
    startTime === ""
      ? ""
      : `${String(startHour + Number(duration)).padStart(2, "0")}:00`;
  const selectableStarts = court.slots.filter(
    (slot) => slot.status === "available" && !isPastSlot(date, slot.startTime),
  );
  const hasBookableStarts = selectableStarts.length > 0;
  const membershipActive =
    membership?.membershipStatus === "active" &&
    membership?.paymentStatus === "SUCCESS" &&
    membership?.expiryDate &&
    new Date(membership.expiryDate) > new Date() &&
    (membership.planType !== "student" || membership.verificationStatus === "approved");

  const timeButtonClass = (slot) => {
    const classes = ["time-button"];
    if (slot.startTime === startTime) classes.push("selected");
    else if (selectedSlotSet.has(slot.startTime)) classes.push("in-block");
    return classes.join(" ");
  };

  return (
    <main className="page-container">
      <span className="eyebrow">YOUR GAME STARTS HERE</span>
      <h1 className="page-title">CONFIRM YOUR BOOKING</h1>
      <form className="booking-layout" onSubmit={handleSubmit}>
        <section className="booking-card">
          <div className="booking-court-banner">INDOOR PICKLEBALL</div>
          <div className="court-switcher-pills" role="group" aria-label="Select court">
            {(allCourts.length ? allCourts : []).map((c, index) => {
              const cid = c?.court?._id || c?._id;
              const isSelected = String(cid) === String(courtId);
              const label = c?.court?.name || `Court ${c?.court?.courtNumber || index + 1}`;
              const firstAvailableStart = (c?.slots || []).find((s) => s?.status === "available" && !isPastSlot(date, s.startTime))?.startTime || "";
              const selectedStart = (activeCourt?.slots || []).some((s) => s?.startTime === startTime && s?.status === "available") ? startTime : "";
              return (
                <button
                  type="button"
                  key={cid || index}
                  className={`court-pill${isSelected ? " active" : ""}`}
                  style={isSelected ? { background: "#D4FF59", color: "#090D0E", fontWeight: "bold" } : {}}
                  onClick={() => {
                    setSelectedCourtId(String(cid));
                    setStartTime("");
                    setBookWholeCourt(false);
                    const urlParams = new URLSearchParams();
                    urlParams.set("date", date);
                    urlParams.set("start", selectedStart || firstAvailableStart || "");
                    navigate(`/book/${cid}?${urlParams.toString()}`);
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="date-pills" role="group" aria-label="Quick date" ref={datePillsRef}>
            {/* Sliding indicator pill */}
            <div className="date-pill-sliding-indicator" ref={slidingIndicatorRef} aria-hidden="true" />
            {quickDays.map((day, i) => {
              const availability = allDatesAvailability[day] || { hasAvailable: false, isFullDayTournament: false };
              const isActive = day === date;
              let pillClass = "date-pill";
              let tooltip = "";

              if (isActive) {
                pillClass += " active";
              } else if (availability.isFullDayTournament) {
                pillClass += " no-availability";
                tooltip = "Full-day tournament";
              } else if (availability.hasAvailable) {
                pillClass += " has-availability";
              } else {
                pillClass += " no-availability";
                tooltip = "No slots available";
              }

              return (
                <button
                  type="button"
                  key={day}
                  className={pillClass}
                  aria-pressed={isActive}
                  onClick={() => {
                    setDate(day);
                    setStartTime("");
                    setBookWholeCourt(false);
                  }}
                  title={tooltip}
                >{i === 0 ? "Today" : i === 1 ? "Tomorrow" : prettyDay(day)}</button>
              );
            })}
          </div>
          <h2>{activeCourt?.court?.name || activeCourt?.name || ""}</h2>
          <div className="booking-price">
            ₹{hourlyRate.toLocaleString("en-IN")} <span>/ court / hour</span>
          </div>
          <label htmlFor="date">Playing date</label>
          <input
            id="date"
            className="booking-input"
            type="date"
            min={today()}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setStartTime("");
              setBookWholeCourt(false);
            }}
          />
          <label>Choose start time</label>
          <div className="time-grid">
            {court.slots.map((slot) => {
              const past = isPastSlot(date, slot.startTime);
              const selectable = slot.status === "available" && !past;
              const tournamentLabel = (slot.blockedReason || "").split("\n").find(reason => /tournament/i.test(reason));
              const isTournament = Boolean(tournamentLabel);
              // Compact one-line label so every tile keeps an identical height.
              const blockLabel = isTournament
                ? "TOURNAMENT"
                : slot.status === "full"
                  ? "FULL"
                  : slot.status === "blocked"
                    ? ((slot.blockedReason || "").split("\n").find(reason => /coaching/i.test(reason)) ? "COACHING" : "BLOCKED")
                    : null;
              return (
                <button
                  type="button"
                  key={slot.startTime}
                  disabled={!selectable}
                  className={timeButtonClass(slot)}
                  title={
                    past
                      ? "This time has already passed"
                      : isTournament
                        ? `Tournament: ${tournamentLabel.replace(/^Tournament:\s*/i, "")}`
                        : slot.blockedReason || slot.status
                  }
                  onClick={() => {
                    if (selectable) {
                      setStartTime(slot.startTime);
                      setBookWholeCourt(false);
                    }
                  }}
                >
                  {formatTime12h(slot.startTime)}
                  {slot?.status === "available" && (
                    <span className="slot-spot-count">
                      {slot.remainingCapacity === 4 ? (
                        "4 spots"
                      ) : slot.remainingCapacity === 3 ? (
                        "3 spots"
                      ) : slot.remainingCapacity === 2 ? (
                        "2 left"
                      ) : "1 left"
                    }
                    </span>
                  )}
                  {blockLabel && (
                    <span className="slot-muted-label" style={{ fontSize: "0.65rem", fontFamily: "var(--font-mono)", textTransform: "uppercase" }}>
                      {blockLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!hasBookableStarts && (
            <p className="error-message">
              No available start times for this date.
            </p>
          )}
          <label>Duration</label>
          <div className="pill-row duration-pills" role="group" aria-label="Duration">
            {[1, 2, 3, 4].map((n) => {
              const disabled = startTime !== "" && n > maxDuration;
              return (
                <button
                  type="button"
                  key={n}
                  className={`pill-button${duration === n ? " active" : ""}${disabled ? " disabled" : ""}`}
                  disabled={disabled || !startTime}
                  onClick={() => !disabled && startTime && setDuration(n)}
                >
                  {n} {n === 1 ? "hour" : "hours"}
                </button>
              );
            })}
          </div>
          {(() => {
            if (!startTime) return null;
            const disabledDurations = [1,2,3,4].filter((n) => n > maxDuration);
            if (disabledDurations.length === 0) return null;
            const minD = Math.min(...disabledDurations);
            const maxD = Math.max(...disabledDurations);
            const contiguous = disabledDurations.length === maxD - minD + 1;
            let msg;
            if (minD === 2 && maxD === 4 && contiguous) msg = "2+ hours unavailable: consecutive slot is booked or past closing";
            else if (minD === 3 && maxD === 4 && contiguous) msg = "3–4 hours unavailable: extends past closing or hits a booked slot";
            else if (minD === 4 && maxD === 4) msg = "4 hours unavailable: extends past 11:00 PM closing";
            else msg = `${disabledDurations.join(", ")} hours unavailable`;
            return <p className="pill-reason">{msg}</p>;
          })()}
          {startTime && maxDuration === 0 && (
            <p className="error-message">
              This start time can no longer be booked. Please choose another
              time.
            </p>
          )}
          {startTime && duration > maxDuration && maxDuration > 0 && (
            <p className="booking-note">
              Only up to {maxDuration} {maxDuration === 1 ? "hour" : "hours"}{" "}
              available from {formatTime12h(startTime)}.
            </p>
          )}
          <label>Players in your booking</label>
          <div className="pill-row players-pills" role="group" aria-label="Players in your booking">
            {[1, 2, 3, 4].map((n) => {
              const disabled = n > availablePlayers;
              return (
                <button
                  type="button"
                  key={n}
                  className={`pill-button${playerCount === n ? " active" : ""}${disabled ? " disabled" : ""}`}
                  disabled={disabled || !startTime}
                  onClick={() => {
                    if (disabled || !startTime) return;
                    const count = n;
                    setPlayerCount(count);
                    if (count !== 2) setBookWholeCourt(false);
                  }}
                >
                  {n} {n === 1 ? "Player" : "Players"}
                </button>
              );
            })}
          </div>
          {playerCount === 2 && (
            <div className="whole-court-option">
              <label
                className={`whole-court-toggle${bookWholeCourt ? " selected" : ""}`}
                htmlFor="book-whole-court"
              >
                <input
                  id="book-whole-court"
                  type="checkbox"
                  checked={bookWholeCourt}
                  disabled={!canBookWholeCourt && !bookWholeCourt}
                  onChange={(event) => setBookWholeCourt(event.target.checked)}
                />
                <span>
                  <strong>Reserve the whole court</strong>
                  <small>Hold all 4 spots; the full court rate applies.</small>
                </span>
              </label>
              {!startTime && (
                <p className="booking-note">
                  Choose a start time to check whole-court availability.
                </p>
              )}
              {startTime && !canBookWholeCourt && (
                <p className="booking-note">
                  Whole-court booking requires all 4 spots to be free for every
                  selected hour.
                </p>
              )}
            </div>
          )}
          {startTime && availablePlayers === 0 && (
            <p className="error-message">
              There are not enough spaces for this duration. Choose another time
              or shorten the booking.
            </p>
          )}
          <p className="booking-note">
            Up to four players can share each court hour. The fee is split
            equally across everyone booked for each hour; shares update as
            players join or cancel.
          </p>
        </section>
        <aside className="booking-summary">
          <h2>Booking Summary</h2>
          {membershipActive && (
            <div className="membership-booking-banner">
              <strong>{membership.planType === "student" ? "Student" : "Adult"} membership active</strong>
              <span>{membership.remainingHours} booking hours remaining</span>
              <small>Reservation uses 1 hour and has a ₹0 booking charge.</small>
            </div>
          )}
          <p>
            <strong>Court:</strong> {activeCourt?.court?.name || activeCourt?.name || ""}
          </p>
          <p>
            <strong>Date:</strong> {formatBookingDate(date)}
          </p>
          <p>
            <strong>Time:</strong>{" "}
            {startTime
              ? `${formatTime12h(startTime)} – ${formatTime12h(endTime)}`
              : "Choose a time"}
          </p>
          <p>
            <strong>Duration:</strong> {duration} hour(s)
          </p>
          <p>
            <strong>Players:</strong> {playerCount}
          </p>
          {bookWholeCourt && (
            <p>
              <strong>Reservation:</strong> Whole court (all 4 spots)
            </p>
          )}
          <div className="summary-total">
            <span>Total court cost</span>
            <strong>₹{courtTotal.toFixed(2)}</strong>
          </div>
          <p>
            <strong>Your group share: ₹{total.toFixed(2)}</strong>
          </p>
          <p>
            <strong>
              Each player pays: ₹
              {(playerCount ? total / playerCount : 0).toFixed(2)}
            </strong>
          </p>
          <label htmlFor="phone">Phone Number (10 digits, required)</label>
          <input
            id="phone"
            className="booking-input"
            type="tel"
            inputMode="numeric"
            placeholder="e.g. 9876543210"
            value={phone}
            onChange={(event) =>
              setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))
            }
            required
          />
          {error && <p className="error-message">{error}</p>}
          <button
            type="submit"
            className="auth-button"
            disabled={!isAvailable || submitting}
          >{submitting ? "Processing..." : membershipActive ? "Reserve Using Membership" : `Pay ₹${total.toFixed(2)}`}</button>
          <div style={{ display: "block", textAlign: "center", lineHeight: "1.55", fontSize: "0.8rem", marginTop: "0.85rem" }}>
            By proceeding, you agree to our{" "}
            <Link to="/policies/terms" className="legal-link">Terms of Service</Link>,{" "}
            <Link to="/policies/privacy" className="legal-link">Privacy Policy</Link>, and{" "}
            <Link to="/policies/payments" className="legal-link">Payment Policy</Link>.
          </div>
          <p className="booking-note">
            Availability is checked again by the server when you confirm.
            Payment is processed securely by Razorpay.
          </p>
        </aside>
      </form>
      <p style={{ marginTop: 20 }}>
        <button
          type="button"
          className="secondary-button"
          onClick={() => navigate("/courts")}
        >
          ← See all courts and availability
        </button>
      </p>
    </main>
  );
}
