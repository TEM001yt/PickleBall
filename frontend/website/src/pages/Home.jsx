import { Link } from "react-router-dom";
import { useRef } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  Users,
  Clock,
  Trophy,
  Phone,
  Mail,
  MapPinned,
} from "lucide-react";
import womenlog from "../images/femalecoaching.png";
import menlog from "../images/mencoaching.png";
import kidlog from "../images/kidcoaching.png";
import { FaFacebookF, FaTwitter, FaInstagram, FaYoutube } from "react-icons/fa";
import { getToken } from "../utils/auth";
export default function Home() {
  const courtsLink = getToken() ? "/courts" : "/login";
  const courtHighlightsRef = useRef(null);
  const coachingHighlightsRef = useRef(null);

  const scrollHighlights = (ref, direction) => {
    const grid = ref.current;
    if (!grid) return;

    const card = grid.querySelector(".highlight-card");
    const distance = card ? card.offsetWidth + 14 : grid.clientWidth;
    grid.scrollBy({ left: direction * distance, behavior: "smooth" });
  };

  const steps = [
    {
      number: "01",
      title: "Pick a court",
      body: "Choose any available court and time slot that works for you.",
    },
    {
      number: "02",
      title: "Book your spot",
      body: "Confirm your booking and pay securely online in seconds.",
    },
    {
      number: "03",
      title: "Show up & play",
      body: "Walk in, grab a paddle, and own the game.",
    },
  ];

  const amenities = [
    { label: "Open play", value: "Up to 4 players per court" },
    { label: "Rate", value: "₹600 / hour" },
    { label: "Hours", value: "5:00 AM – 11:00 PM" },
    { label: "Standby", value: "Walk-in welcome, subject to availability" },
    { label: "Cancellation", value: "Free up to 3 hours before play" },
  ];

  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">INDOOR PICKLEBALL CLUB</span>

          <h1>
            Book your court.
            <br />
            <span>Own the game.</span>
          </h1>

          <p>
            Reserve a court, join open play, or sign up for the next tournament
            in just a few taps.
          </p>

          <div className="hero-actions">
            <Link to={courtsLink} className="primary-button">
              Book a Court <ArrowRight size={19} />
            </Link>

            <Link to="/events" className="secondary-button">
              Upcoming Tournaments
            </Link>
          </div>

          <div className="hero-features">
            <span>
              <MapPin size={17} /> Find Courts
            </span>
            <span>
              <CalendarDays size={17} /> Easy Booking
            </span>
            <span>
              <Users size={17} /> Meet Players
            </span>
          </div>
        </div>
      </section>

      <section className="court-highlights">
        <div className="section-head">
          <span className="eyebrow">Live Court Highlights</span>
          <h2>Courts are waiting.</h2>
        </div>

        <div className="highlights-carousel">
          <div className="highlights-grid" ref={courtHighlightsRef}>
            <div className="highlight-card">
              <div className="highlight-icon">
                <Clock size={20} />
              </div>
              <div className="highlight-body">
                <h3>Open Play</h3>
                <p>Up to 4 players per court, all skill levels welcome.</p>
              </div>
            </div>

            <div className="highlight-card">
              <div className="highlight-icon">
                <div className="highlight-rupee">₹</div>
              </div>
              <div className="highlight-body">
                <h3>₹600 / hour</h3>
                <p>Transparent hourly rate, no hidden fees.</p>
              </div>
            </div>

            <div className="highlight-card">
              <div className="highlight-icon">
                <Trophy size={20} />
              </div>
              <div className="highlight-body">
                <h3>Tournaments</h3>
                <p>Weekly brackets and community events.</p>
              </div>
            </div>
          </div>
          <div
            className="highlight-controls"
            aria-label="Court highlights controls"
          >
            <button
              type="button"
              className="highlight-arrow highlight-arrow-prev"
              onClick={() => scrollHighlights(courtHighlightsRef, -1)}
              aria-label="Previous highlight"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="highlight-arrow highlight-arrow-next"
              onClick={() => scrollHighlights(courtHighlightsRef, 1)}
              aria-label="Next highlight"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </section>

      <section className="court-highlights">
        <div className="section-head">
          <span className="eyebrow">Live Court Highlights</span>
          <h2>Coaching Available</h2>
        </div>

        <div className="highlights-carousel">
          <div className="highlights-grid" ref={coachingHighlightsRef}>
            <div className="highlight-card">
              <div className="highlight-body">
                <img
                  src={womenlog}
                  alt="Women Coaching"
                  style={{ width: "80%", height: "auto", marginLeft: "10%" }}
                />
                <h3 style={{ textAlign: "center" }}>Women's Coaching </h3>
              </div>
            </div>

            <div className="highlight-card">
              <div className="highlight-body">
                <img
                  src={menlog}
                  alt="Men Coaching"
                  style={{ width: "50%", height: "auto", marginLeft: "25%" }}
                />
                <h3 style={{ textAlign: "center" }}>Men's Coaching</h3>
              </div>
            </div>

            <div className="highlight-card">
              <div className="highlight-body">
                <img
                  src={kidlog}
                  alt="Kids Coaching"
                  style={{ width: "50%", height: "auto", marginLeft: "25%" }}
                />
                <h3 style={{ textAlign: "center" }}>Kids' Coaching</h3>
              </div>
            </div>
          </div>
          <div
            className="highlight-controls"
            aria-label="Coaching highlights controls"
          >
            <button
              type="button"
              className="highlight-arrow highlight-arrow-prev"
              onClick={() => scrollHighlights(coachingHighlightsRef, -1)}
              aria-label="Previous coaching highlight"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="highlight-arrow highlight-arrow-next"
              onClick={() => scrollHighlights(coachingHighlightsRef, 1)}
              aria-label="Next coaching highlight"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </section>

      <section className="how-it-works">
        <div className="section-head">
          <span className="eyebrow">How it works</span>
          <h2>Book in three steps.</h2>
        </div>

        <div className="steps-grid">
          {steps.map((step) => (
            <div className="step-card" key={step.number}>
              <div className="step-number">{step.number}</div>
              <div className="step-body">
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="amenities-rules">
        <div className="section-head">
          <span className="eyebrow">Venue &amp; rules</span>
          <h2>Know before you play.</h2>
        </div>

        <div className="amenities-grid">
          {amenities.map((item) => (
            <div className="amenity-card" key={item.label}>
              <span className="amenity-label">{item.label}</span>
              <span className="amenity-value">{item.value}</span>
            </div>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <div
          className="footer-grid"
          style={{
            maxWidth: "1200px",
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "1.4fr 1fr 1fr 1.5fr",
            gap: "2.5rem",
          }}
        >
          {/* Brand Column */}
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
          >
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(1.5rem, 4vw, 2.5rem)",
                fontWeight: "var(--font-weight-black)",
                color: "var(--text-primary)",
              }}
            >
              thecourtyard<span style={{ color: '#D4FF59' }}>.</span>
            </div>
            <p
              style={{
                fontFamily: "var(--font-sans)",
                fontSize: "0.875rem",
                color: "var(--text-secondary)",
                margin: "0",
                lineHeight: "1.4",
              }}
            >
              Indoor Pro Pickleball Club • Bikarnakatte, Mangalore
            </p>
            <div style={{ display: "inline-flex", gap: "0.5rem" }}>
              <Link
                to="/courts"
                className="primary-button"
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: "0.875rem",
                  padding: "0.5rem 1rem",
                  background: "var(--accent-lime)",
                  color: "var(--bg-base)",
                  borderRadius: "var(--radius)",
                  transition: "var(--transition)",
                }}
              >
                Book a Court →
              </Link>
            </div>
          </div>

          {/* OUR STORY Column */}
          <div>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#D4FF59",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              OUR STORY
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", fontFamily: "var(--font-sans)" }}>
              <Link
                to="/about/about"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                About
              </Link>
              <Link
                to="/about/promise"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Our Promise
              </Link>
              <Link
                to="/about/faqs"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                FAQ's
              </Link>
              <Link
                to="/about/contact"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Contact Us
              </Link>
              <Link
                to="/about/pickle-talk"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Pickle Talk
              </Link>
            </div>
          </div>

          {/* POLICIES Column */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", fontFamily: "var(--font-sans)" }}>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#D4FF59",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              POLICIES
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", fontFamily: "var(--font-sans)" }}>
              <Link
                to="/policies/privacy"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Privacy Policy
              </Link>
              <Link
                to="/policies/terms"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Terms of Service
              </Link>
              <Link
                to="/policies/payments"
                style={{ textDecoration: "none", color: "var(--text-primary)", fontFamily: "var(--font-sans)", transition: "var(--transition)" }}
              >
                Payments
              </Link>
            </div>
          </div>

          {/* CONTACT INFO Column */}
          <div style={{ fontFamily: "var(--font-sans)", gap: "0.65rem" }}>
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#D4FF59",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              CONTACT INFO
            </span>
            <a
              href="tel:+918296505003"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <Phone size={17} /> +918296505003
            </a>
            <a
              href="tel:+917795171717"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <Phone size={17} /> +917795171717
            </a>
            <a
              href="tel:+919916100942"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <Phone size={17} /> +919916100942
            </a>
            <a
              href="mailto:info@example.com"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <Mail size={17} /> info@example.com
            </a>
            <a
              href="https://maps.app.goo.gl/s3QGJJGxEx5apsdQ7"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                transition: "var(--transition)",
              }}
            >
              <MapPinned size={17} /> Ground of Padavu Megina Mane,
              Bikarnakatte, Mangalore
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                transition: "var(--transition)",
              }}
            >
              <FaFacebookF /> Facebook
            </a>
            <a
              href="https://www.instagram.com/thecourtyard.official"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--text-primary)",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                transition: "var(--transition)",
              }}
            >
              <FaInstagram /> Instagram
            </a>
          </div>
        </div>

        <div
          className="footer-note"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "20px",
            marginTop: "2rem",
            fontFamily: "var(--font-sans)",
            fontSize: "13px",
          }}
        >
          <p>© 2026 www.thecourtyard.in. All rights reserved</p>
        </div>
      </footer>
    </main>
  );
}
