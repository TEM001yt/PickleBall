
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Admin = require("../models/Admin");
const getJwtSecret = require("../utils/jwtSecret");

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Please login to access this resource"
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      getJwtSecret()
    );

    const accountType = decoded.accountType || "player";

    if (accountType === "admin") {
      const admin = await Admin.findById(decoded.id);
      if (!admin) {
        return res.status(401).json({
          success: false,
          message: "Admin account not found"
        });
      }
      req.admin = admin;
    } else if (accountType === "player" || accountType === "user") {
      const user = await User.findById(decoded.id);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Player account not found"
        });
      }
      if (user.role === "admin") {
        return res.status(401).json({
          success: false,
          message: "This older admin account must be recreated through /admin/register"
        });
      }
      req.user = user;
    } else {
      return res.status(401).json({
        success: false,
        message: "Invalid account type"
      });
    }

    next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token"
    });
  }
};

module.exports = protect;
