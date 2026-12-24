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
  Trophy
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getToken } from "../utils/auth";

const formatCurrency = amount => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

export default function Subscription() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/api/subscriptions/plans")
      .then(data => setPlans(data.plans || []))
      .catch(requestError => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const getStarted = planType => {
    if (!getToken()) {
      navigate(`/login?redirect=${encodeURIComponent(`/subscription/checkout?plan=${planType}`)}`);
      return;
    }
    navigate(`/subscription/checkout?plan=${planType}`);
  };

  const benefits = [
    { icon: BadgeCheck, title: "Priority booking", text: "Reserve preferred court access before standard availability fills." },
    { icon: Trophy, title: "Member-exclusive tournaments", text: "Take part in member-only competitions and club events." },
    { icon: ShieldCheck, title: "Special offers", text: "Receive selected discounts and member promotions." },
    { icon: History, title: "Booking history", text: "Review every membership reservation in one place." },
    { icon: RotateCcw, title: "Membership renewal", text: "Renew your membership before or after expiry." },
    { icon: BellRing, title: "Member notifications", text: "Get payment, verification and expiry updates." }
  ];

  const steps = [
    "Choose your subscription plan.",
    "Complete payment.",
    "Membership gets activated.",
    "Start booking your PickleBall court."
  ];

  return (
    <main className="subscription-page">
      <section className="subscription-hero">
        <div className="subscription-hero-content">
          <span className="eyebrow">MEMBER ACCESS</span>
          <h1>PickleBall Membership</h1>
          <p>Play More. Pay Less. Be a Member!</p>
          <button type="button" className="primary-button" onClick={() => document.querySelector("#subscription-plans")?.scrollIntoView({ behavior: "smooth" })}>
            View memberships <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <section className="subscription-section" id="subscription-plans">
        <div className="subscription-section-heading">
          <span className="eyebrow">CHOOSE YOUR PLAN</span>
          <h2>Membership plans</h2>
        </div>
        {loading ? <p className="subscription-loading">Loading memberships...</p> : error ? <p className="error-message">{error}</p> : (
          <div className="subscription-plan-grid">
            {["student", "adult"].map(planType => {
              const plan = plans.find(item => item.planType === planType);
              const fallbackPrice = planType === "student" ? 2000 : 8000;
              const title = planType === "student" ? "STUDENT MEMBERSHIP" : "ADULT MEMBERSHIP";
              const planBenefits = plan?.benefits?.length ? plan.benefits : planType === "student"
                ? ["Student ID verification required", "Membership booking access", "Booking history", "Membership validity tracking", "Student-exclusive benefits"]
                : ["Priority booking", "Membership booking access", "Booking history", "Membership validity tracking", "Exclusive member benefits"];
              return (
                <article className={`subscription-plan-card ${planType}`} key={planType}>
                  <div className="subscription-plan-icon"><Crown size={26} /></div>
                  <h3>{title}</h3>
                  <div className="subscription-price">{formatCurrency(plan?.price || fallbackPrice)} <span>/ membership</span></div>
                  <div className="subscription-plan-config">
                    <span><CalendarCheck size={16} /> Duration: {plan?.durationDays ? `${plan.durationDays} days` : "Configured by admin"}</span>
                    <span><BadgeCheck size={16} /> Included hours: {plan?.totalHours ? plan.totalHours : "Configured by admin"}</span>
                  </div>
                  <ul>
                    {planBenefits.map(benefit => <li key={benefit}><ShieldCheck size={17} /> {benefit}</li>)}
                  </ul>
                  <button type="button" className="auth-button" onClick={() => getStarted(planType)} disabled={!plan?.durationDays || !plan?.totalHours}>
                    Get Started
                  </button>
                  {(!plan?.durationDays || !plan?.totalHours) && <p className="subscription-config-note">Registration opens after an administrator confirms duration and included hours.</p>}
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
        {getToken() && <Link to="/my-membership" className="primary-button">View My Membership <ArrowRight size={18} /></Link>}
      </section>
    </main>
  );
}
