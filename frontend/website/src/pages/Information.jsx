import { Navigate, useParams } from "react-router-dom";
import BackButton from "../components/BackButton.jsx";

const informationContent = {
  about: {
    title: "About The Courtyard",
    content: (
      <>
        <p>The Courtyard is an indoor pickleball club built for players of every skill level. We provide an easy place to reserve courts, meet players, join open play, and take part in local tournaments.</p>
        <h3>Our club</h3>
        <p>Located in Padavu Megina Mane, Bikarnakatte, Mangalore, The Courtyard brings pickleball, coaching, community play, and competitive events together under one roof.</p>
        <h3>Playing hours</h3>
        <p>Courts are available from 5:00 AM to 11:00 PM, subject to bookings and venue schedules.</p>
      </>
    )
  },
  promise: {
    title: "Our Promise",
    content: (
      <>
        <p>We aim to make every court booking simple, transparent, and enjoyable.</p>
        <ul>
          <li>Clear court rates and booking summaries before payment.</li>
          <li>Secure Razorpay checkout for live bookings.</li>
          <li>Availability verified again during confirmation.</li>
          <li>Up to four players may share a court booking.</li>
          <li>Friendly venue support and clearly explained booking policies.</li>
        </ul>
        <p>Our goal is to provide safe, organized play and a welcoming community for beginners and experienced players alike.</p>
      </>
    )
  },
  faqs: {
    title: "Frequently Asked Questions",
    content: (
      <div className="faq-list">
        <details>
          <summary>How do I book a court?</summary>
          <p>Open Book a Court, choose an available date and time, enter the required player and phone details, and confirm the displayed amount.</p>
        </details>
        <details>
          <summary>How many players can use a court?</summary>
          <p>Each court booking supports up to four players. You can also reserve all four spots when the whole-court option is available.</p>
        </details>
        <details>
          <summary>What payment methods are supported?</summary>
          <p>Live bookings use secure Razorpay checkout. Available payment options are shown inside the checkout and may include cards, UPI, and net banking.</p>
        </details>
        <details>
          <summary>Can I cancel a booking?</summary>
          <p>Cancellation options and eligibility are shown on My Bookings. Approved refunds are processed through the original payment provider.</p>
        </details>
        <details>
          <summary>What should I do if a payment succeeds but the booking does not appear?</summary>
          <p>Keep your Razorpay payment reference and contact the venue. The venue can verify the transaction and resolve the booking status.</p>
        </details>
      </div>
    )
  },
  contact: {
    title: "Contact Us",
    content: (
      <>
        <h3>Phone</h3>
        <p><a href="tel:+918296505003">+91 82965 05003</a></p>
        <p><a href="tel:+917795171717">+91 77951 71717</a></p>
        <p><a href="tel:+919916100942">+91 99161 00942</a></p>
        <h3>Email</h3>
        <p><a href="mailto:info@example.com">info@example.com</a></p>
        <h3>Address</h3>
        <p>Ground of Padavu Megina Mane, Bikarnakatte, Mangalore.</p>
        <h3>Social</h3>
        <p><a href="https://www.instagram.com/thecourtyard.official" target="_blank" rel="noreferrer">Instagram</a></p>
        <p><a href="https://facebook.com" target="_blank" rel="noreferrer">Facebook</a></p>
      </>
    )
  },
  "pickle-talk": {
    title: "Pickle Talk",
    content: (
      <>
        <p>Pickle Talk is our community space for pickleball updates, player conversations, upcoming matches, and club announcements.</p>
        <h3>Join the community</h3>
        <p>Visit the <a href="/community">Community page</a> to view the latest stories and updates from The Courtyard.</p>
        <h3>Upcoming games</h3>
        <p>Check <a href="/events">Events</a> for tournaments and planned activities, or visit <a href="/courts">Courts</a> to reserve your next game.</p>
      </>
    )
  }
};

export default function Information() {
  const { section } = useParams();
  const information = informationContent[section];

  if (!information) return <Navigate to="/about/about" replace />;

  return (
    <main className="information-page">
      <div style={{ marginBottom: "1.5rem" }}>
        <BackButton />
      </div>
      <span className="eyebrow">THE COURTYARD</span>
      <h1 className="page-title">{information.title}</h1>
      <article className="information-content">{information.content}</article>
    </main>
  );
}
