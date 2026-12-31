import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  CalendarCheck,
  CheckCircle2,
  Crown,
  History,
  RotateCcw,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getToken } from "../utils/auth";

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export default function Subscription() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/subscriptions/plans")
      .then((data) => setPlans(data.plans || []))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const getStarted = (planType) => {
    if (!getToken()) {
      navigate(
        `/login?redirect=${encodeURIComponent(`/subscription/checkout?plan=${planType}`)}`,
      );
      return;
    }
    navigate(`/subscription/checkout?plan=${planType}`);
  };

  const benefits = [
    {
      icon: BadgeCheck,
      title: "Priority booking",
      text: "Reserve preferred court access before standard availability fills.",
    },
    {
      icon: Trophy,
      title: "Member-exclusive tournaments",
      text: "Take part in member-only competitions and club events.",
    },
    {
      icon: ShieldCheck,
      title: "Special offers",
      text: "Receive selected discounts and member promotions.",
    },
    {
      icon: History,
      title: "Booking history",
      text: "Review every membership reservation in one place.",
    },
    {
      icon: RotateCcw,
      title: "Membership renewal",
      text: "Renew your membership before or after expiry.",
    },
    {
      icon: BellRing,
      title: "Member notifications",
      text: "Get payment, verification and expiry updates.",
    },
  ];

  const highlights = [
    {
      title: "Pre-loaded Court Hours",
      text: "Book sessions directly from your membership balance with zero per-game checkout.",
    },
    {
      title: "Priority Court Access",
      text: "Reserve high-demand evening and weekend slots ahead of standard bookings.",
    },
    {
      title: "Club Tournaments & Perks",
      text: "Unlock member-only events, renewal tracking, and exclusive club offers.",
    },
  ];

  return (
    <main className="subscription-page">
      <style>{`
        .subscription-page h1,
        .subscription-page h2 {
          font-family: var(--font-display) !important;
          font-weight: 900 !important;
          font-style: italic !important;
          text-transform: uppercase;
          letter-spacing: -0.02em;
          line-height: 1.08;
        }
        .subscription-page .eyebrow,
        .subscription-page .subscription-price,
        .subscription-page .subscription-step-card > span,
        .subscription-page .mini-step-number {
          font-family: var(--font-mono) !important;
          font-style: normal !important;
        }
        .subscription-page .eyebrow {
          letter-spacing: 0.12em;
          text-transform: uppercase;
          display: block;
          margin-bottom: 0.5rem;
        }
        .subscription-hero-split {
          max-width: 1200px;
          margin: 0 auto;
          padding: 3rem 1.5rem 2rem;
          display: grid;
          grid-template-columns: 1.1fr 0.9fr;
          gap: 3rem;
          align-items: start;
        }
        @media (max-width: 900px) {
          .subscription-hero-split {
            grid-template-columns: 1fr;
            gap: 2.5rem;
            padding-top: 2rem;
          }
        }
        .subscription-hero-left {
          display: flex;
          flex-direction: column;
        }
        .subscription-hero-left h1 {
          font-size: clamp(2.5rem, 6vw, 4rem);
          margin-bottom: 1rem;
        }
        .subscription-hero-left p {
          font-size: 1.15rem;
          margin-bottom: 2.5rem;
          opacity: 0.9;
        }
        .subscription-mini-steps {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.5rem 1rem;
          border-top: 1px solid rgba(255,255,255,0.1);
          padding-top: 2rem;
        }
        [data-theme="light"] .subscription-mini-steps {
          border-top-color: rgba(0,0,0,0.1);
        }
        @media (min-width: 600px) {
          .subscription-mini-steps {
            grid-template-columns: repeat(4, 1fr);
          }
        }
        .mini-step-item {
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
        }
        .mini-step-number {
          font-size: 0.75rem;
          color: #D4FF59;
          font-weight: 600;
        }
        [data-theme="light"] .mini-step-number {
          color: #17752F;
        }
        .mini-step-text {
          font-size: 0.8rem;
          line-height: 1.3;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        .subscription-plan-card.is-clickable {
          cursor: pointer;
          transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
        }
        .subscription-plan-card.is-clickable:hover {
          transform: translateY(-4px);
          border-color: #D4FF59;
          box-shadow: 0 12px 30px rgba(212, 255, 89, 0.12);
        }
        .subscription-plan-cta {
          margin-top: auto;
          padding-top: 1.25rem;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          font-family: var(--font-mono);
          font-size: 0.85rem;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--text-primary, #ffffff);
          transition: color 0.2s ease;
        }
        .subscription-plan-cta svg {
          transition: transform 0.2s ease;
        }
        .subscription-plan-card.is-clickable:hover .subscription-plan-cta {
          color: #D4FF59;
        }
        [data-theme="light"] .subscription-plan-card.is-clickable:hover .subscription-plan-cta {
          color: #17752F;
        }
        .subscription-plan-card.is-clickable:hover .subscription-plan-cta svg {
          transform: translateX(4px);
        }
        .subscription-plan-card.is-disabled {
          cursor: not-allowed;
          opacity: 0.7;
        }
        .subscription-plan-card.is-disabled .subscription-plan-cta {
          opacity: 0.45;
        }
        .subscription-page .subscription-plan-grid {
          display: grid !important;
          grid-template-columns: 1fr !important;
          width: 100% !important;
        }
        .subscription-page .subscription-price {
          white-space: nowrap;
        }
        .subscription-benefit-grid {
          padding: 2rem 1.5rem 3.5rem !important;
          gap: 1rem !important;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
        }
        @media (max-width: 1000px) {
          .subscription-benefit-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 600px) {
          .subscription-benefit-grid {
            grid-template-columns: 1fr;
          }
        }
        .subscription-benefit-card {
          padding: 1.25rem !important;
        }
        .subscription-highlight-list {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .highlight-item {
          display: flex;
          align-items: flex-start;
          gap: 1rem;
        }
        .highlight-icon {
          color: #D4FF59;
          flex-shrink: 0;
          margin-top: 0.15rem;
        }
        [data-theme="light"] .highlight-icon {
          color: #17752F;
        }
        .highlight-title {
          font-family: var(--font-display) !important;
          font-weight: 900 !important;
          font-style: italic !important;
          text-transform: uppercase;
          font-size: 1.1rem;
          margin-bottom: 0.25rem;
          line-height: 1.2;
        }
        .highlight-text {
          font-size: 0.9rem;
          line-height: 1.4;
          opacity: 0.85;
        }
      `}</style>

      <section className="subscription-hero-split">
        <div className="subscription-hero-left">
          <span className="eyebrow">MEMBER ACCESS</span>
          <h1>PICKLEBALL MEMBERSHIP</h1>
          <p>Play More. Pay Less. Be a Member!</p>
          <div className="subscription-highlight-list">
            {highlights.map(({ title, text }) => (
              <div className="highlight-item" key={title}>
                <CheckCircle2 size={20} className="highlight-icon" />
                <div className="highlight-content">
                  <h3 className="highlight-title">{title}</h3>
                  <p className="highlight-text">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="subscription-hero-right">
          {loading ? (
            <p className="subscription-loading">Loading memberships...</p>
          ) : error ? (
            <p className="error-message">{error}</p>
          ) : (
            <div
              className="subscription-plan-grid"
              style={{ maxWidth: "520px", margin: "0 auto" }}
            >
              {["adult"].map((planType) => {
              const plan = plans.find((item) => item.planType === planType);
              const fallbackPrice = 8000;
              const title = "CLUB MEMBERSHIP";
              const planBenefits = plan?.benefits?.length
                ? plan.benefits
                : [
                    "Priority booking",
                    "Membership booking access",
                    "Booking history",
                    "Membership validity tracking",
                    "Exclusive member benefits",
                  ];
              const isDisabled = !plan?.durationDays || !plan?.totalHours;

              return (
                <article
                  className={`subscription-plan-card ${planType} ${isDisabled ? "is-disabled" : "is-clickable"}`}
                  key={planType}
                  role="button"
                  tabIndex={isDisabled ? -1 : 0}
                  aria-disabled={isDisabled}
                  onClick={() => !isDisabled && getStarted(planType)}
                  onKeyDown={(e) => {
                    if (!isDisabled && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      getStarted(planType);
                    }
                  }}
                >
                  <div className="subscription-plan-icon">
                    <Crown size={26} />
                  </div>
                  <h3>{title}</h3>
                  <div className="subscription-price">
                    {formatCurrency(plan?.price || fallbackPrice)}{" "}
                    <span>/ membership</span>
                  </div>
                  <div className="subscription-plan-config">
                    <span>
                      <CalendarCheck size={16} /> Duration:{" "}
                      {plan?.durationDays
                        ? `${plan.durationDays} days`
                        : "Configured by admin"}
                    </span>
                    <span>
                      <BadgeCheck size={16} /> Included hours:{" "}
                      {plan?.totalHours
                        ? plan.totalHours
                        : "Configured by admin"}
                    </span>
                  </div>
                  <ul>
                    {planBenefits.map((benefit) => (
                      <li key={benefit}>
                        <ShieldCheck size={17} /> {benefit}
                      </li>
                    ))}
                  </ul>
                  <span className="subscription-plan-cta">
                    Get Started <ArrowRight size={16} />
                  </span>

                  {isDisabled && (
                    <p className="subscription-config-note">
                      Registration opens after an administrator confirms
                      duration and included hours.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          )}
        </div>
      </section>

      <section className="subscription-section">
        <div className="subscription-section-heading">
          <span className="eyebrow">MEMBER PERKS</span>
          <h2>Membership benefits</h2>
        </div>
        <div className="subscription-benefit-grid">
          {benefits.map(({ icon: Icon, title, text }) => (
            <article className="subscription-benefit-card" key={title}>
              <Icon size={24} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="subscription-dashboard-link">
        {getToken() && (
          <Link to="/my-membership" className="primary-button">
            View My Membership <ArrowRight size={18} />
          </Link>
        )}
      </section>
    </main>
  );
}
