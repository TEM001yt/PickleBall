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
            Book your court
            <br />
            <span>Own the game</span>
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
            <Link to="/coaching" className="highlight-card" style={{ textDecoration: "none" }}>
              <div className="highlight-body">
                <img
                  src={womenlog}
                  alt="Women Coaching"
                  style={{ width: "80%", height: "auto", marginLeft: "10%" }}
                />
                <h3 style={{ textAlign: "center" }}>Women's Coaching </h3>
              </div>
            </Link>

            <Link to="/coaching" className="highlight-card" style={{ textDecoration: "none" }}>
              <div className="highlight-body">
                <img
                  src={menlog}
                  alt="Men Coaching"
                  style={{ width: "50%", height: "auto", marginLeft: "25%" }}
                />
                <h3 style={{ textAlign: "center" }}>Men's Coaching</h3>
              </div>
            </Link>

            <Link to="/coaching" className="highlight-card" style={{ textDecoration: "none" }}>
              <div className="highlight-body">
                <img
                  src={kidlog}
                  alt="Kids Coaching"
                  style={{ width: "50%", height: "auto", marginLeft: "25%" }}
                />
                <h3 style={{ textAlign: "center" }}>Kids' Coaching</h3>
              </div>
            </Link>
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

      <footer
        className="site-footer"
        style={{
          padding: "3.5rem 1.5rem 2rem",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <style>{`
          .site-footer .footer-heading {
            color: #D4FF59;
          }
          [data-theme="light"] .site-footer .footer-heading {
            color: #14532D !important;
          }
          .site-footer .footer-link {
            color: var(--text-primary, rgba(255, 255, 255, 0.85));
            text-decoration: none;
            font-family: var(--font-sans);
            font-size: 0.95rem;
            transition: color 0.2s ease, transform 0.2s ease;
            width: fit-content;
          }
          .site-footer .footer-link:hover,
          .site-footer .footer-link:hover svg {
            color: #D4FF59 !important;
            transform: translateX(3px);
          }
          [data-theme="light"] .site-footer .footer-link:hover,
          [data-theme="light"] .site-footer .footer-link:hover svg {
            color: #15803D !important;
          }
        `}</style>

        <div
          className="footer-grid"
          style={{
            maxWidth: "1200px",
            margin: "0 auto",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "2.5rem",
          }}
        >
          {/* OUR STORY Column */}
          <div>
            <span
              className="footer-heading"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              OUR STORY
            </span>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.7rem",
              }}
            >
              <Link to="/about/about" className="footer-link">
                About
              </Link>
              <Link to="/about/promise" className="footer-link">
                Our Promise
              </Link>
              <Link to="/about/faqs" className="footer-link">
                FAQ's
              </Link>
              <Link to="/about/contact" className="footer-link">
                Contact Us
              </Link>
              <Link to="/about/pickle-talk" className="footer-link">
                Pickle Talk
              </Link>
            </div>
          </div>

          {/* POLICIES Column */}
          <div>
            <span
              className="footer-heading"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              POLICIES
            </span>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.7rem",
              }}
            >
              <Link to="/policies/privacy" className="footer-link">
                Privacy Policy
              </Link>
              <Link to="/policies/terms" className="footer-link">
                Terms of Service
              </Link>
              <Link to="/policies/payments" className="footer-link">
                Payments
              </Link>
            </div>
          </div>

          {/* CONTACT INFO Column */}
          <div>
            <span
              className="footer-heading"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                marginBottom: "1rem",
                display: "block",
              }}
            >
              CONTACT INFO
            </span>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.85rem",
              }}
            >
              <a
                href="tel:+918296505003"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <Phone
                  size={17}
                  style={{ marginTop: "0.2rem", flexShrink: 0 }}
                />
                <span>+918296505003</span>
              </a>
              <a
                href="tel:+917795171717"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <Phone
                  size={17}
                  style={{ marginTop: "0.2rem", flexShrink: 0 }}
                />
                <span>+917795171717</span>
              </a>
              <a
                href="tel:+919916100942"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <Phone
                  size={17}
                  style={{ marginTop: "0.2rem", flexShrink: 0 }}
                />
                <span>+919916100942</span>
              </a>
              <a
                href="mailto:info@example.com"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <Mail
                  size={17}
                  style={{ marginTop: "0.2rem", flexShrink: 0 }}
                />
                <span>info@example.com</span>
              </a>
              <a
                href="https://www.google.com/maps/place/TheCourtyard-+Pickleball+Court/@12.8713084,74.8694469,14z/data=!4m6!3m5!1s0x3ba35bb02520e79b:0x4b3524c098f4c563!8m2!3d12.8856062!4d74.8665164!16s%2Fg%2F11z1k8krzd?entry=ttu"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <MapPin
                  size={17}
                  style={{ marginTop: "0.2rem", flexShrink: 0 }}
                />
                <span>
                  Ground of Padavu Megina Mane, Bikarnakatte, Mangalore
                </span>
              </a>
              <a
                href="https://facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <FaFacebookF style={{ marginTop: "0.2rem", flexShrink: 0 }} />
                <span>Facebook</span>
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-link"
                style={{
                  display: "inline-flex",
                  alignItems: "flex-start",
                  gap: "0.65rem",
                  lineHeight: "1.45",
                }}
              >
                <FaInstagram style={{ marginTop: "0.2rem", flexShrink: 0 }} />
                <span>Instagram</span>
              </a>
            </div>
          </div>
        </div>

        <div
          className="footer-note"
          style={{
            maxWidth: "1200px",
            margin: "2.5rem auto 0",
            paddingTop: "1.5rem",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            textAlign: "center",
            fontFamily: "var(--font-sans)",
            fontSize: "13px",
            opacity: 0.65,
          }}
        >
          <p>© 2026 www.thecourtyard.in. All rights reserved</p>
        </div>
      </footer>
    </main>
  );
}
