import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Users,
  Clock,
  Trophy,
} from "lucide-react";
import womenlog from "../images/femalecoaching.png";
import menlog from "../images/mencoaching.png";
import kidlog from "../images/kidcoaching.png";

export default function Home() {
  const courtsLink = localStorage.getItem("token") ? "/courts" : "/login";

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

        <div className="highlights-grid">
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
      </section>

      <section className="court-highlights">
        <div className="section-head">
          <span className="eyebrow">Live Court Highlights</span>
          <h2>Coaching Available</h2>
        </div>

        <div className="highlights-grid">
          <div className="highlight-card">
            <div className="highlight-body">
              <img
                src={womenlog}
                alt="Women Coaching"
                style={{ width: "80%", height: "auto",marginLeft: "10%" }}
              />
              <h3 style={{textAlign: "center"}}>Women's Coaching </h3>
            </div>
          </div>

          <div className="highlight-card">
            <div className="highlight-body">
              <img
                src={menlog}
                alt="Men Coaching"
                style={{ width: "50%", height: "auto" ,marginLeft: "25%" }}
              />
              <h3 style={{textAlign: "center"}}>Men's Coaching</h3>
             
            </div>
          </div>

          <div className="highlight-card">
            <div className="highlight-body">
              <img
                src={kidlog}
                alt="Kids Coaching"
                style={{ width: "50%", height: "auto" , marginLeft: "25%" }}
              />
              <h3 style={{textAlign: "center"}}>Kids' Coaching</h3>
             
            </div>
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
            <span className="footer-group-title">Quick links</span>
            <Link to="/">Home</Link>
            <Link to="/courts">Courts</Link>
            <Link to="/events">Events</Link>
            <Link to="/community">Community</Link>
          </div>

          <div className="footer-group">
            <span className="footer-group-title">Account</span>
            <Link to="/login">Login</Link>
            <Link to="/register">Join Now</Link>
          </div>
        </div>

        <div className="footer-note">
          Indoor Pickleball Club &bull; Hours: 5:00 AM – 11:00 PM
        </div>
      </footer>
    </main>
  );
}
