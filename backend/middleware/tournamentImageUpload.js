const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const tournamentImageDirectory = path.join(__dirname, "..", "uploads", "tournaments");
const allowedImageTypes = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"]
};

const storage = multer.diskStorage({
  destination(req, file, callback) {
    fs.mkdir(tournamentImageDirectory, { recursive: true }, error => callback(error, tournamentImageDirectory));
  },
  filename(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomBytes(16).toString("hex")}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extensions = allowedImageTypes[file.mimetype];
    if (!extensions || !extensions.includes(path.extname(file.originalname).toLowerCase())) {
      return callback(new Error("Upload a JPG, PNG, or WebP image."));
    }
    callback(null, true);
  }
});

const uploadTournamentImage = (req, res, next) => {
  upload.single("image")(req, res, error => {
    if (!error) return next();
    const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
      ? "Tournament images must be 5 MB or smaller."
      : error.message;
    res.status(400).json({ success: false, message });
  });
};

const hasValidImageSignature = async file => {
  const buffer = await fs.promises.readFile(file.path);
  if (file.mimetype === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return file.mimetype === "image/webp" &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP";
};

const storedImagePath = file => `/uploads/tournaments/${file.filename}`;

const deleteStoredImage = async imagePath => {
  if (typeof imagePath !== "string" || !imagePath.startsWith("/uploads/tournaments/")) return;
  const filename = path.basename(imagePath);
  if (!filename || filename !== imagePath.slice("/uploads/tournaments/".length)) return;
  try {
    await fs.promises.unlink(path.join(tournamentImageDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};

module.exports = {
  uploadTournamentImage,
  hasValidImageSignature,
  storedImagePath,
  deleteStoredImage
};
