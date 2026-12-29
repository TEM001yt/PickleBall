import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BadgeCheck, ShieldCheck } from "lucide-react";

export default function Coaching() {
  const navigate = useNavigate();

  const programs = [
    {
      key: "kids",
      title: "KIDS COACHING",
      price: 2000,
      desc: "Age-appropriate fundamentals, agility & footwork drills, paddle control, and supervised match play.",
      cta: "Book Kids Coaching",
      link: "/about/contact?program=kids",
    },
    {
      key: "adult",
      title: "ADULTS COACHING",
      price: 3000,
      desc: "Stroke mechanics, kitchen/dink control, third-shot drop strategy, and competitive doubles tactics.",
      cta: "Book Adult Coaching",
      link: "/about/contact?program=adult",
    },
  ];

  const formatCurrency = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN")}`;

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
      `}</style>

      <section className="subscription-hero">
        <div className="subscription-hero-content">
          <span className="eyebrow">ACADEMY & TRAINING</span>
          <h1>PICKLEBALL COACHING</h1>
          <p>Structured coaching sessions led by certified coaches at The Courtyard, Bikarnakatte, Mangalore.</p>
        </div>
      </section>

      <section className="subscription-section" id="coaching-programs">
        <div className="subscription-section-heading">
          <span className="eyebrow">CHOOSE YOUR PROGRAM</span>
          <h2>Coaching programs</h2>
        </div>
        <div className="subscription-plan-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {programs.map((p) => (
            <article
              className="subscription-plan-card is-clickable"
              key={p.key}
              role="button"
              tabIndex={0}
              onClick={() => navigate(p.link)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigate(p.link);
                }
              }}
            >
              <div className="subscription-plan-icon">
                <BadgeCheck size={26} />
              </div>
              <h3>{p.title}</h3>
              <div className="subscription-price">
                {formatCurrency(p.price)} <span>/ program</span>
              </div>
              <p style={{ color: "var(--text-secondary, rgba(255,255,255,0.7))" }}>{p.desc}</p>
              <span className="subscription-plan-cta">
                {p.cta} <ArrowRight size={16} />
              </span>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
