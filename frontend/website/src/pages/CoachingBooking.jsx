
import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Trophy,
  Users,
  ShieldCheck,
  CheckCircle2,
  UserRound,
  Phone,
  Mail,
} from "lucide-react";
import { apiRequest } from "../services/api";

import coachImage from "../images/nishan.png";

export default function CoachingBooking() {
  const [searchParams] = useSearchParams();

  const [program, setProgram] = useState(
    searchParams.get("program") === "adult" ? "adult" : "kids"
  );

  const [submitted, setSubmitted] = useState(false);
  const [kidsPrice, setKidsPrice] = useState(2000);
  const [adultPrice, setAdultPrice] = useState(3000);
  const [loadingPricing, setLoadingPricing] = useState(true);

  const [form, setForm] = useState({
    parentName: "",
    playerName: "",
    age: "",
    gender: "",
    phone: "",
    email: "",
    experience: "",
    goals: "",
  });

  const isKids = program === "kids";
  const price = isKids ? kidsPrice : adultPrice;

  useEffect(() => {
    const fetchPricing = async () => {
      try {
        const data = await apiRequest("/api/coaching/config");
        if (data.success) {
          setKidsPrice(data.kidsPrice);
          setAdultPrice(data.adultPrice);
        }
      } catch (e) {
        // fallback to defaults
      } finally {
        setLoadingPricing(false);
      }
    };
    fetchPricing();
  }, []);

  const updateForm = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    console.log({
      program,
      price,
      ...form,
    });

    setSubmitted(true);
  };

  return (
    <main className="cb-page">

      <style>{`

        .cb-page {
          min-height: 100vh;
          background: #090909;
          color: #fff;
          padding-bottom: 70px;
        }

        .cb-page * {
          box-sizing: border-box;
        }

        .cb-page .eyebrow {
          color: #D4FF59;
          font-family: var(--font-mono);
          font-size: 0.72rem;
          letter-spacing: 0.13em;
          font-weight: 600;
          text-transform: uppercase;
        }

        .cb-top {
          padding: 16px 7%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #292929;
        }

        .cb-back {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #aaa;
          text-decoration: none;
          font-size: 0.85rem;
        }

        .cb-back:hover {
          color: #D4FF59;
        }

        .cb-brand {
          font-weight: 800;
          letter-spacing: 1px;
          font-size: 0.9rem;
        }

        .cb-brand span {
          color: #D4FF59;
          font-size: 0.7rem;
          margin-left: 5px;
        }

        .cb-hero {
          text-align: center;
          padding: 60px 20px 50px;
          background:
            radial-gradient(
              ellipse at top,
              rgba(212,255,89,0.09),
              transparent 65%
            );
        }

        .cb-hero h1 {
          font-family: var(--font-display);
          font-size: clamp(2.3rem, 5vw, 3.8rem);
          font-weight: 900;
          font-style: italic;
          line-height: 1.05;
          margin: 15px 0;
        }

        .cb-hero p {
          color: #aaa;
          max-width: 550px;
          margin: auto;
          line-height: 1.7;
        }

        .cb-layout {
          max-width: 1150px;
          margin: auto;
          padding: 0 20px;
          display: grid;
          grid-template-columns: 340px minmax(0, 1fr);
          gap: 25px;
          align-items: start;
        }

        .cb-sidebar {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .cb-card {
          background: #141414;
          border: 1px solid #292929;
          border-radius: 15px;
          padding: 22px;
        }

        .cb-program-card h2 {
          font-size: 1.35rem;
          margin: 12px 0 20px;
        }

        .cb-program-options {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .cb-option {
          width: 100%;
          padding: 15px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          text-align: left;
          background: #1c1c1c;
          border: 1px solid #333;
          border-radius: 10px;
          color: white;
          cursor: pointer;
          transition: 0.2s ease;
        }

        .cb-option.active {
          border-color: #D4FF59;
          background: rgba(212,255,89,0.07);
        }

        .cb-option strong,
        .cb-option small {
          display: block;
        }

        .cb-option strong {
          font-size: 0.9rem;
        }

        .cb-option small {
          color: #999;
          margin-top: 5px;
        }

        .cb-option > span {
          color: #D4FF59;
          font-weight: 800;
          white-space: nowrap;
        }

        .cb-price {
          margin-top: 22px;
          border-top: 1px solid #333;
          padding-top: 18px;
        }

        .cb-price > span,
        .cb-price > strong,
        .cb-price > small {
          display: block;
        }

        .cb-price > span {
          color: #aaa;
          font-size: 0.85rem;
          margin-bottom: 7px;
        }

        .cb-price strong {
          font-size: 1.9rem;
          color: #D4FF59;
        }

        .cb-price small {
          color: #999;
        }

        .cb-coach-image {
          width: 100%;
          height: 230px;
          object-fit: cover;
          object-position: center 25%;
          border-radius: 10px;
          margin: 15px 0;
        }

        .cb-coach-card h3 {
          font-size: 1.3rem;
          margin-bottom: 10px;
        }

        .cb-coach-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #D4FF59;
          font-size: 0.78rem;
        }

        .cb-coach-card p {
          color: #aaa;
          font-size: 0.85rem;
          line-height: 1.6;
          margin: 14px 0;
        }

        .cb-coach-stats {
          display: flex;
          flex-direction: column;
          gap: 12px;
          border-top: 1px solid #333;
          padding-top: 15px;
        }

        .cb-coach-stats span {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.8rem;
          color: #ddd;
        }

        .cb-coach-stats svg {
          color: #D4FF59;
        }

        .cb-trust {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }

        .cb-trust > svg {
          color: #D4FF59;
          flex-shrink: 0;
        }

        .cb-trust strong {
          font-size: 0.82rem;
        }

        .cb-trust p {
          color: #999;
          font-size: 0.75rem;
          line-height: 1.5;
          margin-top: 5px;
        }

        /* Registration Form */

        .cb-form-card {
          padding: 30px;
        }

        .cb-form-heading {
          margin-bottom: 30px;
        }

        .cb-form-heading h2 {
          font-size: 1.7rem;
          margin: 12px 0;
        }

        .cb-form-heading p {
          color: #999;
          font-size: 0.88rem;
          line-height: 1.6;
        }

        .cb-section-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 20px 0;
          margin-top: 8px;
          border-bottom: 1px solid #303030;
        }

        .cb-section-heading > span {
          width: 35px;
          height: 35px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 8px;
          background: rgba(212,255,89,0.12);
          color: #D4FF59;
          font-weight: 800;
        }

        .cb-section-heading h3 {
          font-size: 1rem;
          margin-bottom: 5px;
        }

        .cb-section-heading p {
          color: #888;
          font-size: 0.78rem;
        }

        .cb-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          padding: 22px 0;
        }

        .cb-field {
          display: flex;
          flex-direction: column;
          gap: 9px;
          min-width: 0;
        }

        .cb-field.full {
          grid-column: 1 / -1;
        }

        .cb-field label {
          color: #ddd;
          font-size: 0.82rem;
          font-weight: 600;
        }

        .cb-field input,
        .cb-field select,
        .cb-field textarea {
          width: 100%;
          min-width: 0;
          padding: 13px 14px;
          background: #1d1d1d;
          border: 1px solid #383838;
          border-radius: 8px;
          color: white;
          outline: none;
          font-family: inherit;
          font-size: 0.85rem;
          transition: 0.2s ease;
        }

        .cb-field input:focus,
        .cb-field select:focus,
        .cb-field textarea:focus {
          border-color: #D4FF59;
          box-shadow: 0 0 0 2px rgba(212,255,89,0.08);
        }

        .cb-field input::placeholder,
        .cb-field textarea::placeholder {
          color: #777;
        }

        .cb-field select {
          cursor: pointer;
        }

        .cb-field select option {
          background: #1d1d1d;
          color: white;
        }

        .cb-field textarea {
          resize: vertical;
          line-height: 1.5;
        }

        .cb-input-wrap {
          position: relative;
        }

        .cb-input-wrap svg {
          position: absolute;
          left: 13px;
          top: 50%;
          transform: translateY(-50%);
          color: #888;
          pointer-events: none;
        }

        .cb-input-wrap input {
          padding-left: 42px;
        }

        .cb-summary {
          background: #1c1c1c;
          border: 1px solid #343434;
          border-radius: 10px;
          padding: 18px;
          margin-top: 20px;
          display: flex;
          justify-content: space-between;
          gap: 15px;
        }

        .cb-summary span,
        .cb-summary strong {
          display: block;
        }

        .cb-summary span {
          color: #999;
          font-size: 0.75rem;
          margin-bottom: 7px;
        }

        .cb-summary strong {
          font-size: 0.95rem;
        }

        .cb-summary > div:last-child strong {
          color: #D4FF59;
          font-size: 1.2rem;
        }

        .cb-consent {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          margin: 22px 0;
          color: #aaa;
          font-size: 0.78rem;
          line-height: 1.6;
          cursor: pointer;
        }

        .cb-consent input {
          accent-color: #D4FF59;
          margin-top: 3px;
          flex-shrink: 0;
        }

        .cb-submit {
          width: 100%;
          min-height: 52px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          background: #D4FF59;
          color: #101010;
          border: none;
          border-radius: 8px;
          font-weight: 900;
          font-size: 0.85rem;
          cursor: pointer;
          transition: 0.2s ease;
        }

        .cb-submit:hover {
          background: #c2ed45;
          transform: translateY(-2px);
        }

        .cb-note {
          color: #888;
          font-size: 0.74rem;
          text-align: center;
          line-height: 1.6;
          margin-top: 15px;
        }

        .cb-success {
          min-height: 450px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          gap: 18px;
        }

        .cb-success svg {
          color: #D4FF59;
        }

        .cb-success p {
          color: #aaa;
          max-width: 400px;
          line-height: 1.6;
        }

        .cb-success button {
          background: #D4FF59;
          border: none;
          border-radius: 8px;
          padding: 12px 20px;
          font-weight: 700;
          cursor: pointer;
        }

        @media (max-width: 850px) {
          .cb-layout {
            grid-template-columns: 1fr;
            max-width: 650px;
          }
        }

        @media (max-width: 550px) {
          .cb-top {
            padding: 15px 5%;
          }

          .cb-brand {
            font-size: 0.7rem;
          }

          .cb-hero {
            padding: 40px 18px;
          }

          .cb-form-card {
            padding: 20px 15px;
          }

          .cb-grid {
            grid-template-columns: 1fr;
          }

          .cb-field.full {
            grid-column: auto;
          }

          .cb-summary {
            flex-direction: column;
          }
        }

        /* ===== LIGHT MODE OVERRIDES ===== */
        [data-theme="light"] .cb-page {
          background: #F6F5F0;
          color: #0F172A;
        }

        [data-theme="light"] .cb-top {
          border-bottom-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-back {
          color: #64748B;
        }

        [data-theme="light"] .cb-back:hover {
          color: #17752F;
        }

        [data-theme="light"] .cb-brand {
          color: #0F172A;
        }

        [data-theme="light"] .cb-brand span {
          color: #17752F;
        }

        [data-theme="light"] .cb-hero {
          background:
            radial-gradient(
              ellipse at top,
              rgba(23, 117, 47, 0.08),
              transparent 65%
            );
        }

        [data-theme="light"] .cb-hero h1 {
          color: #0F172A;
        }

        [data-theme="light"] .cb-hero p {
          color: #64748B;
        }

        [data-theme="light"] .cb-hero .eyebrow {
          color: #17752F;
        }

        [data-theme="light"] .cb-card {
          background: #FFFFFF;
          border-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-option {
          background: #F8FAFC;
          border-color: rgba(15, 23, 42, 0.12);
          color: #0F172A;
        }

        [data-theme="light"] .cb-option:hover {
          border-color: #17752F;
        }

        [data-theme="light"] .cb-option.active {
          border-color: #17752F;
          background: rgba(23, 117, 47, 0.08);
        }

        [data-theme="light"] .cb-option small {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-option > span {
          color: #17752F;
        }

        [data-theme="light"] .cb-price {
          border-top-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-price > span {
          color: #64748B;
        }

        [data-theme="light"] .cb-price strong {
          color: #17752F;
        }

        [data-theme="light"] .cb-price small {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-program-card h2,
        [data-theme="light"] .cb-coach-card h3,
        [data-theme="light"] .cb-form-heading h2 {
          color: #0F172A;
        }

        [data-theme="light"] .cb-program-card .eyebrow,
        [data-theme="light"] .cb-coach-card .eyebrow,
        [data-theme="light"] .cb-form-heading .eyebrow {
          color: #17752F;
        }

        [data-theme="light"] .cb-coach-badge {
          color: #17752F;
        }

        [data-theme="light"] .cb-coach-card p {
          color: #64748B;
        }

        [data-theme="light"] .cb-coach-stats {
          border-top-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-coach-stats span {
          color: #64748B;
        }

        [data-theme="light"] .cb-coach-stats svg {
          color: #17752F;
        }

        [data-theme="light"] .cb-trust > svg {
          color: #17752F;
        }

        [data-theme="light"] .cb-trust strong {
          color: #0F172A;
        }

        [data-theme="light"] .cb-trust p {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-form-heading p {
          color: #64748B;
        }

        [data-theme="light"] .cb-section-heading {
          border-bottom-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-section-heading > span {
          background: rgba(23, 117, 47, 0.12);
          color: #17752F;
        }

        [data-theme="light"] .cb-section-heading h3 {
          color: #0F172A;
        }

        [data-theme="light"] .cb-section-heading p {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-field label {
          color: #334155;
        }

        [data-theme="light"] .cb-field input,
        [data-theme="light"] .cb-field select,
        [data-theme="light"] .cb-field textarea {
          background: #F8FAFC;
          border-color: rgba(15, 23, 42, 0.2);
          color: #0F172A;
        }

        [data-theme="light"] .cb-field input:focus,
        [data-theme="light"] .cb-field select:focus,
        [data-theme="light"] .cb-field textarea:focus {
          border-color: #17752F;
          box-shadow: 0 0 0 2px rgba(23, 117, 47, 0.12);
        }

        [data-theme="light"] .cb-field input::placeholder,
        [data-theme="light"] .cb-field textarea::placeholder {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-field select {
          color: #0F172A;
        }

        [data-theme="light"] .cb-field select option {
          background: #FFFFFF;
          color: #0F172A;
        }

        [data-theme="light"] .cb-input-wrap svg {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-summary {
          background: #F8FAFC;
          border-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .cb-summary span {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-summary strong {
          color: #0F172A;
        }

        [data-theme="light"] .cb-summary > div:last-child strong {
          color: #17752F;
        }

        [data-theme="light"] .cb-consent {
          color: #64748B;
        }

        [data-theme="light"] .cb-consent input {
          accent-color: #17752F;
        }

        [data-theme="light"] .cb-submit {
          background: #17752F;
          color: #FFFFFF;
        }

        [data-theme="light"] .cb-submit:hover {
          background: #14532D;
        }

        [data-theme="light"] .cb-note {
          color: #94A3B8;
        }

        [data-theme="light"] .cb-success h2 {
          color: #0F172A;
        }

        [data-theme="light"] .cb-success p {
          color: #64748B;
        }

        [data-theme="light"] .cb-success svg {
          color: #17752F;
        }

        [data-theme="light"] .cb-success button {
          background: #17752F;
          color: #FFFFFF;
        }

      `}</style>

      {/* HEADER */}

      <header className="cb-top">
        <Link to="/coaching" className="cb-back">
          <ArrowLeft size={17} />
          Back to Coaching
        </Link>

        <div className="cb-brand">
          THE COURTYARD <span>ACADEMY</span>
        </div>
      </header>

      {/* HERO */}

      <section className="cb-hero">
        <span className="eyebrow">ACADEMY & TRAINING</span>

        <h1>
          START YOUR
          <br />
          PICKLEBALL JOURNEY
        </h1>

        <p>
          Take the first step towards improving your game.
          Complete the enrollment form below.
        </p>
      </section>

      <div className="cb-layout">

        {/* LEFT SIDE */}

        <aside className="cb-sidebar">

          {/* PROGRAM */}

          <div className="cb-card cb-program-card">

            <span className="eyebrow">YOUR PROGRAM</span>

            <h2>Choose Your Coaching</h2>

            <div className="cb-program-options">

              <button
                type="button"
                className={`cb-option ${isKids ? "active" : ""}`}
                onClick={() => setProgram("kids")}
              >
                <div>
                  <strong>Kids Coaching</strong>
                  <small>For young players</small>
                </div>
                <span>₹{Number(kidsPrice).toLocaleString("en-IN")}</span>
              </button>

              <button
                type="button"
                className={`cb-option ${!isKids ? "active" : ""}`}
                onClick={() => setProgram("adult")}
              >
                <div>
                  <strong>Adults Coaching</strong>
                  <small>Improve your game</small>
                </div>
                <span>₹{Number(adultPrice).toLocaleString("en-IN")}</span>
              </button>

            </div>

            <div className="cb-price">
              <span>Program Fee</span>
              <strong>
                ₹{price.toLocaleString("en-IN")}
              </strong>
              <small>Per program</small>
            </div>

          </div>

          {/* COACH */}

          <div className="cb-card cb-coach-card">

            <span className="eyebrow">YOUR COACH</span>

            <img
              src={coachImage}
              alt="Nishan Shetty"
              className="cb-coach-image"
            />

            <h3>Nishan Shetty</h3>

            <span className="cb-coach-badge">
              <BadgeCheck size={15} />
              Pickleball Coach
            </span>

            <p>
              Passionate about developing players through
              proper technique, footwork and game strategy.
            </p>

            <div className="cb-coach-stats">
              <span>
                <Trophy size={16} />
                2+ Years Coaching
              </span>

              <span>
                <Users size={16} />
                60+ Students Trained
              </span>
            </div>

          </div>

          {/* TRUST */}

          <div className="cb-card cb-trust">
            <ShieldCheck size={22} />

            <div>
              <strong>Personal Information Protected</strong>
              <p>
                Your details are collected for enrollment
                purposes.
              </p>
            </div>
          </div>

        </aside>

        {/* RIGHT SIDE */}

        <section className="cb-card cb-form-card">

          {submitted ? (

            <div className="cb-success">
              <CheckCircle2 size={55} />

              <h2>Form Details Captured!</h2>

              <p>
                Frontend submission successful.
                Backend integration is required to send
                your enrollment request to The Courtyard.
              </p>

              <button onClick={() => setSubmitted(false)}>
                Review Details
              </button>
            </div>

          ) : (

            <>

              <div className="cb-form-heading">
                <span className="eyebrow">
                  PROGRAM ENROLLMENT
                </span>

                <h2>
                  {isKids
                    ? "Kids Coaching Registration"
                    : "Adult Coaching Registration"}
                </h2>

                <p>
                  Please provide the following information
                  to register for your coaching program.
                </p>
              </div>

              <form onSubmit={handleSubmit}>

                {/* SECTION 01 */}

                <div className="cb-section-heading">
                  <span>01</span>
                  <div>
                    <h3>
                      {isKids
                        ? "Parent / Guardian Information"
                        : "Personal Information"}
                    </h3>
                    <p>Contact details for enrollment.</p>
                  </div>
                </div>

                <div className="cb-grid">

                  <div className="cb-field full">
                    <label>
                      {isKids
                        ? "Parent / Guardian Full Name *"
                        : "Full Name *"}
                    </label>

                    <div className="cb-input-wrap">
                      <UserRound size={18} />
                      <input
                        type="text"
                        name="parentName"
                        placeholder="Enter full name"
                        value={form.parentName}
                        onChange={updateForm}
                        required
                      />
                    </div>
                  </div>

                  <div className="cb-field">
                    <label>Phone Number *</label>

                    <div className="cb-input-wrap">
                      <Phone size={18} />
                      <input
                        type="tel"
                        name="phone"
                        placeholder="10-digit mobile number"
                        pattern="[6-9][0-9]{9}"
                        maxLength={10}
                        value={form.phone}
                        onChange={updateForm}
                        required
                      />
                    </div>
                  </div>

                  <div className="cb-field">
                    <label>Email Address *</label>

                    <div className="cb-input-wrap">
                      <Mail size={18} />
                      <input
                        type="email"
                        name="email"
                        placeholder="Enter email"
                        value={form.email}
                        onChange={updateForm}
                        required
                      />
                    </div>
                  </div>

                </div>

                {/* SECTION 02 */}

                <div className="cb-section-heading">
                  <span>02</span>
                  <div>
                    <h3>
                      {isKids
                        ? "Child's Information"
                        : "Player Information"}
                    </h3>
                    <p>Tell us about the participant.</p>
                  </div>
                </div>

                <div className="cb-grid">

                  <div className="cb-field full">
                    <label>
                      {isKids
                        ? "Child's Full Name *"
                        : "Player Name *"}
                    </label>

                    <input
                      type="text"
                      name="playerName"
                      placeholder="Enter participant's full name"
                      value={form.playerName}
                      onChange={updateForm}
                      required
                    />
                  </div>

                  <div className="cb-field">
                    <label>Age *</label>

                    <input
                      type="number"
                      name="age"
                      placeholder="Enter age"
                      min={isKids ? 7 : 18}
                      max={isKids ? 19 : 100}
                      value={form.age}
                      onChange={updateForm}
                      required
                    />
                  </div>

                  <div className="cb-field">
                    <label>Gender (Optional)</label>

                    <select
                      name="gender"
                      value={form.gender}
                      onChange={updateForm}
                    >
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">
                        Prefer not to say
                      </option>
                    </select>
                  </div>

                </div>

                {/* SECTION 03 */}

                <div className="cb-section-heading">
                  <span>03</span>
                  <div>
                    <h3>Playing Experience</h3>
                    <p>Help us understand the current skill level.</p>
                  </div>
                </div>

                <div className="cb-grid">

                  <div className="cb-field full">
                    <label>Current Playing Level *</label>

                    <select
                      name="experience"
                      value={form.experience}
                      onChange={updateForm}
                      required
                    >
                      <option value="">
                        Select playing experience
                      </option>
                      <option value="Beginner">
                        Beginner – New to Pickleball
                      </option>
                      <option value="Intermediate">
                        Intermediate – Some experience
                      </option>
                      <option value="Advanced">
                        Advanced – Regular player
                      </option>
                    </select>
                  </div>

                  <div className="cb-field full">
                    <label>Training Goals (Optional)</label>

                    <textarea
                      name="goals"
                      rows={4}
                      placeholder="Tell us what you would like to improve..."
                      value={form.goals}
                      onChange={updateForm}
                    />
                  </div>

                </div>

                {/* SUMMARY */}

                <div className="cb-summary">
                  <div>
                    <span>Selected Program</span>
                    <strong>
                      {isKids ? "Kids Coaching" : "Adults Coaching"}
                    </strong>
                  </div>

                  <div>
                    <span>Program Fee</span>
                    <strong>
                      ₹{price.toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>

                {/* CONSENT */}

                <label className="cb-consent">
                  <input type="checkbox" required />
                  <span>
                    I confirm that the information provided is
                    correct and agree to be contacted by The
                    Courtyard regarding this enrollment.
                  </span>
                </label>

                <button type="submit" className="cb-submit">
                  SUBMIT ENROLLMENT REQUEST
                  <ArrowRight size={19} />
                </button>

                <p className="cb-note">
                  Submitting this form does not confirm enrollment
                  or payment. The Courtyard team will contact you
                  regarding the next steps.
                </p>

              </form>

            </>

          )}

        </section>

      </div>

    </main>
  );
}
