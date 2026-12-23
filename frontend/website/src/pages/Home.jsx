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
  MapPinned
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
          <div className="highlight-controls" aria-label="Court highlights controls">
            <button type="button" className="highlight-arrow highlight-arrow-prev" onClick={() => scrollHighlights(courtHighlightsRef, -1)} aria-label="Previous highlight">
              <ChevronLeft size={20} />
            </button>
            <button type="button" className="highlight-arrow highlight-arrow-next" onClick={() => scrollHighlights(courtHighlightsRef, 1)} aria-label="Next highlight">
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
          <div className="highlight-controls" aria-label="Coaching highlights controls">
            <button type="button" className="highlight-arrow highlight-arrow-prev" onClick={() => scrollHighlights(coachingHighlightsRef, -1)} aria-label="Previous coaching highlight">
              <ChevronLeft size={20} />
            </button>
            <button type="button" className="highlight-arrow highlight-arrow-next" onClick={() => scrollHighlights(coachingHighlightsRef, 1)} aria-label="Next coaching highlight">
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

        <div className="footer-links">
          <div className="footer-group">
            <span className="footer-group-title">OUR STORY</span>
            <Link to="/about/about">About</Link>
            <Link to="/about/promise">Our Promise</Link>
            <Link to="/about/faqs">FAQ's</Link>
            <Link to="/about/contact">Contact Us</Link>
            <Link to="/about/pickle-talk">Pickle Talk</Link>
          </div>

          <div className="footer-group">
            <span className="footer-group-title">POLICIES</span>
            <Link to="/policies/privacy">Privacy Policy</Link>
            <Link to="/policies/terms">Terms of Service</Link>
            <Link to="/policies/payments">Payments</Link>
          </div>
          <div className="footer-group">
            <span className="footer-group-title">CONTACT INFO</span>
            <span href="tel:+919876543210" style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "12px", textDecoration: "none" }}>
              <Phone size={17} /> +918296505003, +917795171717, +919916100942
            </span>

            <span href="mailto:info@example.com" style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "12px", textDecoration: "none" }}>
              <Mail size={17} /> info@example.com
            </span  >

            <span style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "12px" }}>
              <MapPinned size={17} /> Ground of Padavu Megina Mane, Bikarnakatte, Mangalore.
            </span>
            <a href="https://facebook.com"><FaFacebookF />  Facebook</a>
            <a href="https://www.instagram.com/thecourtyard.official"><FaInstagram />   Instagram</a>

          </div>

        </div>


        <div className="footer-note" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "20px" }}>
        
          <div> <p> © 2026 www.thecourtyard.in. All rights reserved</p></div>
         
        </div>
       
      </footer>
    </main>
  );
}
