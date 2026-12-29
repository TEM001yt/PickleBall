import { Navigate, useParams } from "react-router-dom";
import BackButton from "../components/BackButton.jsx";

const policyContent = {
  privacy: {
    title: "Privacy Policy",
    content: (
      <>
        <p>We collect only the account, booking, contact, and payment information needed to provide and secure The Courtyard's pickleball services.</p>
        <h3>Information we collect</h3>
        <ul>
          <li>Name, email address, phone number, and account credentials.</li>
          <li>Court, date, time, player, and booking details.</li>
          <li>Payment status and transaction identifiers provided by our payment partner. We do not store your full card or UPI credentials.</li>
        </ul>
        <h3>How information is used</h3>
        <p>Information is used for account access, booking confirmation, availability checks, payment verification, customer support, and preventing fraud or misuse.</p>
        <h3>Payment privacy</h3>
        <p>Online payments are processed securely through Razorpay. Razorpay receives the information required to complete your transaction and applies its own security and privacy controls.</p>
        <h3>Contact</h3>
        <p>For privacy requests or questions, contact us through the contact details shown on this website.</p>
      </>
    )
  },
  terms: {
    title: "Terms of Service",
    content: (
      <>
        <p>By creating an account or booking a court, you agree to use The Courtyard services lawfully and provide accurate booking and contact information.</p>
        <h3>Bookings</h3>
        <ul>
          <li>A booking is confirmed only after successful payment or mock-payment confirmation where test mode is enabled.</li>
          <li>Availability is checked again before confirmation and may change between selection and payment.</li>
          <li>Players must follow venue rules, court timings, and staff instructions.</li>
        </ul>
        <h3>Payment obligations</h3>
        <p>Payment must be completed for the displayed booking amount unless the venue is running the clearly identified mock-payment mode. All applicable charges are shown before checkout.</p>
        <h3>Cancellations and refunds</h3>
        <p>Cancellation and refund eligibility may depend on the venue's cancellation rules and the payment status recorded for a booking. Contact the venue with the booking reference or payment ID for assistance.</p>
      </>
    )
  },
  payments: {
    title: "Payment Policy",
    content: (
      <>
        <p>Booking prices are shown in Indian Rupees (INR) before you proceed. The amount payable is calculated from the court rate, selected duration, player share, and reservation type.</p>
        <h3>Secure checkout</h3>
        <p>Live bookings use Razorpay Checkout. After payment approval, Razorpay returns transaction details that are verified by the server before the booking is confirmed.</p>
        <h3>Payment status</h3>
        <ul>
          <li><strong>Paid:</strong> the payment was received and the booking was confirmed.</li>
          <li><strong>Failed or cancelled:</strong> no booking confirmation is created unless a different transaction succeeds.</li>
          <li><strong>Mock:</strong> test mode is active and no real money is charged.</li>
        </ul>
        <h3>Refunds and disputes</h3>
        <p>If a booking cannot be confirmed after an approved payment, or if you need a refund for an eligible cancellation, contact the venue with the booking date, payment ID, and receipt. Refund timing depends on the payment provider and the issuing bank.</p>
        <h3>Transaction safety</h3>
        <p>Do not share OTPs, passwords, card PINs, or full payment credentials with the venue or any other party. Keep your Razorpay or bank transaction reference for verification.</p>
      </>
    )
  }
};

export default function Policies({ forcedSection }) {
  const { section: routeSection } = useParams();
  const section = forcedSection || routeSection;
  const policy = policyContent[section];

  if (!policy) return <Navigate to="/policies/privacy" replace />;

  return (
    <main className="policy-page">
      <div style={{ marginBottom: "1.5rem" }}>
        <BackButton />
      </div>
      <span className="eyebrow">THE COURTYARD</span>
      <h1 className="page-title">{policy.title}</h1>
      <article className="policy-content">{policy.content}</article>
    </main>
  );
}
