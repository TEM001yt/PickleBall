module.exports = (req, res, next) => {
  if (!req.user || !["player", "user"].includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "Player access only" });
  }
  next();
};
