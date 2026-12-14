const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || process.env.JWS_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return secret;
};

module.exports = getJwtSecret;
