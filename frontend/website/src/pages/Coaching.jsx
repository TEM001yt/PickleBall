import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, ShieldCheck,Trophy,Users,
  Globe,
  GraduationCap,
  CheckCircle2 } from "lucide-react";
import { apiRequest } from "../services/api";
import coachImage from "../images/nishan.png";

export default function Coaching() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([
    {
      key: "kids",
      title: "KIDS COACHING",
      price: 2000,
      desc: "Age-appropriate fundamentals, agility & footwork drills, paddle control, and supervised match play.",
      cta: "Book Kids Coaching",
      link: "/coaching/book?program=kids",
    },
    {
      key: "adult",
      title: "ADULTS COACHING",
      price: 3000,
      desc: "Stroke mechanics, kitchen/dink control, third-shot drop strategy, and competitive doubles tactics.",
      cta: "Book Adult Coaching",
      link: "/coaching/book?program=adult",
    },
  ]);
  const [loading, setLoading] = useState(true);

  const formatCurrency = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN")}`;

  useEffect(() => {
    const fetchPricing = async () => {
      try {
        const data = await apiRequest("/api/coaching/config");
        if (data.success) {
          setPrograms(prev => prev.map(p =>
            p.key === "kids" ? { ...p, price: data.kidsPrice } :
            p.key === "adult" ? { ...p, price: data.adultPrice } :
            p
          ));
        }
      } catch (e) {
        // fallback to defaults
      } finally {
        setLoading(false);
      }
    };
    fetchPricing();
  }, []);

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
          color: #17752F;
        }
        .subscription-plan-card.is-clickable:hover .subscription-plan-cta svg {
          transform: translateX(4px);
        }

        /* ===== COACH PROFILE SECTION ===== */
        .coach-profile-section {
          padding: 55px 8%;
          background: var(--bg-primary, #090909);
        }

        .coach-profile-heading {
          text-align: center;
          margin-bottom: 28px;
        }

        .coach-profile-heading h2 {
          margin: 10px 0;
        }

        .coach-profile-heading p {
          color: var(--text-secondary, #aaa);
        }

        .coach-profile-card {
          max-width: 1150px;
          margin: auto;
          display: grid;
          grid-template-columns: 210px 1fr;
          gap: 25px;
          padding: 20px;
          background: #141414;
          border: 1px solid #292929;
          border-radius: 18px;
          transition: 0.3s ease;
        }

        .coach-profile-card:hover {
          border-color: #D4FF59;
        }

        .coach-photo-wrapper {
          height: 260px;
          overflow: hidden;
          border-radius: 12px;
        }

        .coach-profile-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 25%;
        }

        .coach-main-info h3 {
          font-size: 1.6rem;
          margin: 4px 0 12px;
          color: white;
        }

        .coach-designation {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: #D4FF59;
          border: 1px solid #D4FF59;
          padding: 6px 12px;
          border-radius: 20px;
          font-size: 0.8rem;
        }

        .coach-main-info > p {
          color: #aaa;
          line-height: 1.7;
          margin: 16px 0;
        }

        .coach-stats {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
        }

        .coach-stats div {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #D4FF59;
        }

        .coach-stats svg {
          width: 22px;
        }

        .coach-stats span {
          color: white;
          font-size: 0.8rem;
        }

        .coach-stats strong {
          display: block;
          font-size: 1rem;
        }

        .coach-extra-info {
          grid-column: 1 / -1;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          border-top: 1px solid #333;
          padding-top: 20px;
        }

        .coach-extra-info > div:not(:last-child) {
          border-right: 1px solid #333;
          padding-right: 15px;
        }

        .coach-extra-info h4 {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #D4FF59;
          font-size: 0.8rem;
          margin-bottom: 12px;
        }

        .coach-extra-info p {
          color: #bbb;
          font-size: 0.78rem;
          line-height: 1.5;
          margin: 7px 0;
        }

        @media (max-width: 850px) {
          .coach-extra-info {
            grid-template-columns: repeat(2, 1fr);
          }

          .coach-extra-info > div {
            border-right: none !important;
          }
        }

        @media (max-width: 550px) {
          .coach-profile-section {
            padding: 40px 5%;
          }

          .coach-profile-card {
            grid-template-columns: 1fr;
          }

          .coach-photo-wrapper {
            height: 300px;
          }

          .coach-extra-info {
            grid-template-columns: 1fr;
          }

          .coach-stats {
            gap: 15px;
          }
        }

        /* ===== LIGHT MODE OVERRIDES ===== */
        [data-theme="light"] .subscription-hero {
          background: #F6F5F0;
        }

        [data-theme="light"] .subscription-hero h1,
        [data-theme="light"] .subscription-hero .eyebrow,
        [data-theme="light"] .subscription-hero p {
          color: #0F172A;
        }

        [data-theme="light"] .coach-profile-section {
          background: #FFFFFF;
        }

        [data-theme="light"] .coach-profile-heading h2 {
          color: #0F172A;
        }

        [data-theme="light"] .coach-profile-heading p {
          color: #64748B;
        }

        [data-theme="light"] .coach-profile-heading .eyebrow {
          color: #17752F;
        }

        [data-theme="light"] .coach-profile-card {
          background: #FFFFFF;
          border-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .coach-profile-card:hover {
          border-color: #17752F;
        }

        [data-theme="light"] .coach-main-info h3 {
          color: #0F172A;
        }

        [data-theme="light"] .coach-designation {
          color: #17752F;
          border-color: #17752F;
        }

        [data-theme="light"] .coach-main-info > p {
          color: #64748B;
        }

        [data-theme="light"] .coach-stats div {
          color: #17752F;
        }

        [data-theme="light"] .coach-stats span {
          color: #0F172A;
        }

        [data-theme="light"] .coach-extra-info {
          border-top-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .coach-extra-info > div:not(:last-child) {
          border-right-color: rgba(15, 23, 42, 0.12);
        }

        [data-theme="light"] .coach-extra-info h4 {
          color: #17752F;
        }

        [data-theme="light"] .coach-extra-info p {
          color: #64748B;
        }

        [data-theme="light"] .subscription-section-heading .eyebrow {
          color: #17752F;
        }

        [data-theme="light"] .subscription-section-heading h2 {
          color: #0F172A;
        }

      `}</style>

      <section className="subscription-hero">
        <div className="subscription-hero-content">
          <span className="eyebrow">ACADEMY & TRAINING</span>
          <h1>PICKLEBALL COACHING</h1>
          <p>Structured coaching sessions led by certified coaches at The Courtyard, Bikarnakatte, Mangalore.</p>
        </div>
      </section>

      
<section className="coach-profile-section">

  <div className="coach-profile-heading">
    <span className="eyebrow">MEET YOUR COACH</span>
    <h2>OUR COACH</h2>
    <p>
      Learn from an experienced coach passionate
      about developing pickleball players.
    </p>
  </div>

  <div className="coach-profile-card">

    <div className="coach-photo-wrapper">
      <img
        src={coachImage}
        alt="Nishan Shetty - Pickleball Coach"
        className="coach-profile-image"
      />
    </div>

    <div className="coach-main-info">

      <h3>Nishan Shetty</h3>

      <span className="coach-designation">
        <BadgeCheck size={16} />
        Pickleball Coach at The Courtyard
      </span>

      <p>
        A passionate and dedicated coach committed to
        developing players of all ages and skill levels.
        With experience in coaching and competitive play,
        Nishan focuses on proper technique, footwork,
        strategy, and match awareness to help every
        player improve with confidence.
      </p>

      <div className="coach-stats">

        <div>
          <Trophy />
          <span><strong>2+</strong> Years Coaching</span>
        </div>

        <div>
          <BadgeCheck />
          <span><strong>4+</strong> Years Playing</span>
        </div>

        <div>
          <Users />
          <span><strong>60+</strong> Students Trained</span>
        </div>

      </div>
    </div>

    <div className="coach-extra-info">

      <div>
        <h4><Trophy size={18} /> ACHIEVEMENTS</h4>
        <p>Campus Open at Paddle Theory, Deralakatte – 1st Place</p>
        <p>The Courtyard Community Tournament – 1st Place</p>
        <p>DUPR Ranking – 1st Rank</p>
      </div>

      <div>
        <h4><GraduationCap size={18} /> EXPERIENCE</h4>
        <p>School & College Coaching Camps</p>
        <p>The Courtyard Pickleball Court</p>
        <p>One Live Pickleball Court</p>
      </div>

      <div>
        <h4><CheckCircle2 size={18} /> COACHING FOCUS</h4>
        <p>Techniques, Footwork & Game Strategy</p>
        <p>Match Awareness & Player Development</p>
      </div>

      <div>
        <h4><Globe size={18} /> LANGUAGES</h4>
        <p>English, Hindi, Kannada, Tulu</p>
      </div>

    </div>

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
