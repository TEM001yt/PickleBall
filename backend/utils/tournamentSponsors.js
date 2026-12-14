const parseSponsorList = value => {
  if (value === undefined) return [];
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const normalizeSponsors = value => {
  const sponsors = parseSponsorList(value);
  if (!sponsors) return null;
  const names = new Set();
  const normalized = [];
  for (const sponsor of sponsors) {
    if (!sponsor || typeof sponsor !== "object") return null;
    const name = typeof sponsor.name === "string" ? sponsor.name.trim() : "";
    const rawAmount = sponsor.contributionAmount;
    if (!(typeof rawAmount === "number" || (typeof rawAmount === "string" && rawAmount.trim()))) return null;
    const contributionAmount = Number(rawAmount);
    if (
      !name ||
      name.length > 120 ||
      !Number.isFinite(contributionAmount) ||
      contributionAmount < 0 ||
      names.has(name.toLocaleLowerCase())
    ) return null;
    names.add(name.toLocaleLowerCase());
    normalized.push({ name, contributionAmount });
  }
  return normalized;
};

module.exports = { normalizeSponsors };
