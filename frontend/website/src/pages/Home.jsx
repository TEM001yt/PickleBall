
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  MapPin,
  Users
} from "lucide-react";

export default function Home() {
  const courtsLink = localStorage.getItem("token") ? "/courts" : "/login";

  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">
            PLAY. CONNECT. COMPETE.
          </span>

          <h1>
            FIND YOUR
            <br />
            <span>COURT.</span>
            OWN THE GAME.
          </h1>

          <p>
            Discover courts, meet players and book your
            next pickleball game in just a few clicks.
          </p>

          <div className="hero-actions">
            <Link to={courtsLink} className="primary-button">
              Book a Court <ArrowRight size={19} />
            </Link>

            <Link to="/register" className="secondary-button">
              Join the Community
            </Link>
          </div>

          <div className="hero-features">
            <span><MapPin size={17} /> Find Courts</span>
            <span><CalendarDays size={17} /> Easy Booking</span>
            <span><Users size={17} /> Meet Players</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-circle">
            <div className="ball">●</div>
            <div className="visual-text">
              <span>THE GAME</span>
              <strong>STARTS HERE.</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="intro-section">
        <span className="eyebrow">WELCOME TO PICKLEBALL</span>
        <h2>MORE THAN A GAME.</h2>
        <p>
          Your place to discover courts, book playing time
          and connect with the pickleball community.
        </p>

        <Link to={courtsLink} className="text-link">
          Explore Courts <ArrowRight size={18} />
        </Link>
      </section>
    </main>
  );
}
