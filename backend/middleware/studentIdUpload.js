const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const studentIdDirectory = path.join(__dirname, "..", "uploads", "student-ids");
const allowedTypes = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/pdf": [".pdf"]
};

const storage = multer.diskStorage({
  destination(req, file, callback) {
    fs.mkdir(studentIdDirectory, { recursive: true }, error => callback(error, studentIdDirectory));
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
    const extensions = allowedTypes[file.mimetype];
    if (!extensions || !extensions.includes(path.extname(file.originalname).toLowerCase())) {
      return callback(new Error("Upload a JPG, PNG, or PDF student ID."));
    }
    callback(null, true);
  }
});

const uploadStudentId = (req, res, next) => {
  upload.single("studentId")(req, res, error => {
    if (!error) return next();
    const message = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
      ? "Student ID must be 5 MB or smaller."
      : error.message;
    res.status(400).json({ success: false, message });
  });
};

const storedStudentIdPath = file => `/uploads/student-ids/${file.filename}`;

module.exports = { uploadStudentId, storedStudentIdPath, studentIdDirectory };
