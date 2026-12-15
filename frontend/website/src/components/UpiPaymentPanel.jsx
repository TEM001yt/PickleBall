import { useState } from "react";

// Placeholder keeps the UPI panel (QR, copyable ID, deep link) visible during
// testing until the real venue ID is set via VITE_VENUE_UPI_ID in .env.
export const VENUE_UPI_ID = import.meta.env.VITE_VENUE_UPI_ID || "thecourtyard@upi";

export const buildUpiLink = amount => {
  const value = Number(amount) || 0;
  if (!VENUE_UPI_ID || value <= 0) return "";
  return `upi://pay?pa=${encodeURIComponent(VENUE_UPI_ID)}&pn=${encodeURIComponent("PickleBall")}&am=${value.toFixed(2)}&cu=INR`;
};

export default function UpiPaymentPanel({ amount, children }) {
  const [copied, setCopied] = useState(false);
  const value = Number(amount) || 0;
  const upiLink = buildUpiLink(value);
  const qrUrl = upiLink
    ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=10&data=${encodeURIComponent(upiLink)}`
    : "";

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(VENUE_UPI_ID);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="upi-payment-box">
      <p>Pay <strong>₹{value.toFixed(2)}</strong> to:</p>
      <div className="upi-id-row">
        <code>{VENUE_UPI_ID}</code>
        <button type="button" className="table-action" onClick={copyUpiId}>
          {copied ? "Copied" : "Copy UPI ID"}
        </button>
      </div>
      {qrUrl && <img className="upi-qr" src={qrUrl} alt={`Scan to pay ₹${value.toFixed(2)} via UPI`} />}
      {upiLink && <p><a href={upiLink}>Open in GPay / PhonePe</a></p>}
      <small>Scan the QR with any UPI app, or tap the link on your phone — the exact amount is pre-filled.</small>
      {children}
    </div>
  );
}
