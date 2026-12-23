const sendBookingSms = async ({ phone, message }) => {
  const apiKey = process.env.SMS_PROVIDER_API_KEY;
  const senderId = process.env.SMS_SENDER_ID;
  if (!apiKey || !senderId || !phone) return { sent: false, reason: "SMS not configured" };

  const response = await fetch("https://api.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authkey: apiKey
    },
    body: JSON.stringify({
      sender: senderId,
      mobiles: `91${phone}`,
      message
    })
  });

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    throw new Error(`SMS provider returned ${response.status}${details ? `: ${details.slice(0, 200)}` : ""}`);
  }
  return { sent: true };
};

module.exports = { sendBookingSms };
