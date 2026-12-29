import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BellRing,
  CalendarCheck,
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

  const steps = [
    "Choose your subscription plan.",
    "Complete payment.",
    "Membership gets activated.",
    "Start booking your PickleBall court.",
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
        .subscription-page .subscription-step-card > span {
          font-family: var(--font-mono) !important;
          font-style: normal !important;
        }
        .subscription-page .eyebrow {
          letter-spacing: 0.12em;
          text-transform: uppercase;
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
          color: #15803D;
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
      `}</style>

      <section className="subscription-hero">
        <div className="subscription-hero-content">
          <span className="eyebrow">MEMBER ACCESS</span>
          <h1>PICKLEBALL MEMBERSHIP</h1>
          <p>Play More. Pay Less. Be a Member!</p>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              document
                .querySelector("#subscription-plans")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            View memberships <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <section className="subscription-section" id="subscription-plans">
        <div className="subscription-section-heading">
          <span className="eyebrow">CHOOSE YOUR PLAN</span>
          <h2>Membership plans</h2>
        </div>
        {loading ? (
          <p className="subscription-loading">Loading memberships...</p>
        ) : error ? (
          <p className="error-message">{error}</p>
        ) : (
          <div className="subscription-plan-grid">
            {["student", "adult"].map((planType) => {
              const plan = plans.find((item) => item.planType === planType);
              const fallbackPrice = planType === "student" ? 2000 : 8000;
              const title =
                planType === "student"
                  ? "STUDENT MEMBERSHIP"
                  : "ADULT MEMBERSHIP";
              const planBenefits = plan?.benefits?.length
                ? plan.benefits
                : planType === "student"
                  ? [
                      "Student ID verification required",
                      "Membership booking access",
                      "Booking history",
                      "Membership validity tracking",
                      "Student-exclusive benefits",
                    ]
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

      <section className="subscription-section subscription-how">
        <div className="subscription-section-heading">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2>Join in four simple steps</h2>
        </div>
        <div className="subscription-step-grid">
          {steps.map((step, index) => (
            <article className="subscription-step-card" key={step}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{step}</p>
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
